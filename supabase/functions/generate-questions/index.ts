import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-supabase-client-platform, x-supabase-client-platform-version, x-supabase-client-runtime, x-supabase-client-runtime-version",
};

interface QuestionRequest {
  topic: string;
  subject_id: string;
  paper_id?: string;
  unit_id?: string;
  difficulty: string;
  count: number;
  save_to_db: boolean;
  custom_api_key?: string;
  question_style?: string; // Now accepts any string
  reference_url?: string;
  subject_name?: string;
  question_bank_type_ids?: string[];
}

interface GeneratedQuestion {
  question_text: string;
  options: { a: string; b: string; c: string; d: string };
  correct_answer: string;
  explanation: string;
}

function isValidGeneratedQuestion(q: any): q is GeneratedQuestion {
  if (!q || typeof q !== "object") return false;
  if (typeof q.question_text !== "string" || !q.question_text.trim()) return false;
  if (!q.options || typeof q.options !== "object") return false;
  if (typeof q.options.a !== "string") return false;
  if (typeof q.options.b !== "string") return false;
  if (typeof q.options.c !== "string") return false;
  if (typeof q.options.d !== "string") return false;
  if (typeof q.correct_answer !== "string") return false;
  if (!["a", "b", "c", "d"].includes(q.correct_answer.trim().toLowerCase())) return false;
  return true;
}

/**
 * Extract complete top-level JSON objects from a (possibly truncated) JSON array string.
 * This allows us to salvage valid questions even if the model cuts off mid-object.
 */
function extractJsonObjectsFromMaybeArray(text: string): any[] {
  const out: any[] = [];
  const s = text;
  const startArray = s.indexOf("[");
  const scanFrom = startArray >= 0 ? startArray : 0;

  let inString = false;
  let escape = false;
  let depth = 0;
  let objStart = -1;

  for (let i = scanFrom; i < s.length; i++) {
    const ch = s[i];

    if (escape) {
      escape = false;
      continue;
    }

    if (ch === "\\") {
      if (inString) escape = true;
      continue;
    }

    if (ch === '"') {
      inString = !inString;
      continue;
    }

    if (inString) continue;

    if (ch === "{") {
      if (depth === 0) objStart = i;
      depth++;
      continue;
    }

    if (ch === "}") {
      if (depth > 0) depth--;
      if (depth === 0 && objStart >= 0) {
        const candidate = s.slice(objStart, i + 1);
        try {
          out.push(JSON.parse(candidate));
        } catch {
          // ignore malformed candidate
        }
        objStart = -1;
      }
    }
  }

  return out;
}

// Helper to fetch and extract content from reference URL
async function fetchReferenceContent(url: string): Promise<string> {
  try {
    const response = await fetch(url, {
      headers: {
        "User-Agent": "Mozilla/5.0 (compatible; QuestionBot/1.0)",
      },
    });
    
    if (!response.ok) {
      console.log(`Failed to fetch reference URL: ${response.status}`);
      return "";
    }
    
    const html = await response.text();
    
    // Extract text content from HTML (basic extraction)
    const textContent = html
      .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, "")
      .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, "")
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 5000); // Limit content size
    
    return textContent;
  } catch (error) {
    console.error("Error fetching reference URL:", error);
    return "";
  }
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const authHeader = req.headers.get("Authorization");
    if (!authHeader?.startsWith("Bearer ")) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
    const supabaseAnonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } },
    });

    const token = authHeader.replace("Bearer ", "");
    const { data: claimsData, error: claimsError } = await supabase.auth.getClaims(token);
    if (claimsError || !claimsData?.claims) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const userId = claimsData.claims.sub;

    // Check if user is admin
    const { data: roleData } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .eq("role", "admin")
      .maybeSingle();

    if (!roleData) {
      return new Response(JSON.stringify({ error: "Admin access required" }), {
        status: 403,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    const { 
      topic, 
      subject_id, 
      paper_id, 
      unit_id, 
      difficulty, 
      count, 
      save_to_db, 
      custom_api_key,
      question_style,
      reference_url,
      subject_name,
      question_bank_type_ids = []
    }: QuestionRequest = await req.json();

    if (!topic || !subject_id || !difficulty || !count) {
      return new Response(JSON.stringify({ error: "Missing required fields" }), {
        status: 400,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Use custom Gemini API key if provided, otherwise use Lovable AI Gateway
    const useCustomGemini = !!custom_api_key;
    const LOVABLE_API_KEY = Deno.env.get("LOVABLE_API_KEY");
    
    if (!useCustomGemini && !LOVABLE_API_KEY) {
      return new Response(JSON.stringify({ error: "AI API key not configured" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Fetch reference URL content if provided
    let referenceContent = "";
    if (reference_url) {
      console.log(`Fetching reference content from: ${reference_url}`);
      referenceContent = await fetchReferenceContent(reference_url);
      if (referenceContent) {
        console.log(`Fetched ${referenceContent.length} chars from reference URL`);
      }
    }

    // Map difficulty to Bengali
    const difficultyMap: Record<string, string> = {
      easy: "সহজ",
      medium: "মাধ্যম",
      hard: "কঠিন",
    };
    const difficultyBn = difficultyMap[difficulty] || "মাধ্যম";

    // Determine if this is a math/physics subject for enhanced mathematical content
    const isMathPhysics = subject_name?.toLowerCase().includes("math") || 
                          subject_name?.toLowerCase().includes("গণিত") ||
                          subject_name?.toLowerCase().includes("physics") ||
                          subject_name?.toLowerCase().includes("পদার্থ") ||
                          topic.toLowerCase().includes("math") ||
                          topic.toLowerCase().includes("গণিত") ||
                          topic.toLowerCase().includes("physics") ||
                          topic.toLowerCase().includes("পদার্থ") ||
                          topic.toLowerCase().includes("calculus") ||
                          topic.toLowerCase().includes("ক্যালকুলাস") ||
                          topic.toLowerCase().includes("algebra") ||
                          topic.toLowerCase().includes("বীজগণিত") ||
                          topic.toLowerCase().includes("geometry") ||
                          topic.toLowerCase().includes("জ্যামিতি");

    // Build question style instructions - now handles any custom style text
    let styleInstructions = "";
    if (question_style && question_style.trim()) {
      const styleLower = question_style.toLowerCase().trim();
      
      // Check for specific known styles
      if (styleLower === "hsc_board" || styleLower === "hsc board" || styleLower === "hsc") {
        styleInstructions = `
🎓 HSC বোর্ড পরীক্ষার প্রশ্ন স্টাইল:
- বাংলাদেশের HSC বোর্ড পরীক্ষার মানসম্পন্ন প্রশ্ন তৈরি করুন
- প্রশ্নের ধরন HSC পরীক্ষার সাথে মিলবে
- সিলেবাস অনুযায়ী প্রশ্ন হতে হবে
- বোর্ড পরীক্ষার মতো ভাষা ও ফরম্যাট ব্যবহার করুন
- প্রশ্নগুলো HSC পরীক্ষার্থীদের জন্য উপযোগী হতে হবে`;
      } else if (styleLower === "admission" || styleLower.includes("ভর্তি")) {
        styleInstructions = `
🏛️ বিশ্ববিদ্যালয় ভর্তি পরীক্ষার প্রশ্ন স্টাইল:
- বাংলাদেশের বিভিন্ন বিশ্ববিদ্যালয়ের ভর্তি পরীক্ষার মানের প্রশ্ন তৈরি করুন
- ঢাকা বিশ্ববিদ্যালয়, বুয়েট, মেডিকেল ভর্তি পরীক্ষার স্টাইল অনুসরণ করুন
- প্রশ্নগুলো challenging ও analytical হতে হবে
- সমস্যা সমাধানের দক্ষতা যাচাই করে এমন প্রশ্ন দিন
- সাধারণ প্রশ্নের চেয়ে একটু কঠিন ও tricky প্রশ্ন তৈরি করুন`;
      } else if (styleLower.includes("medical") || styleLower.includes("মেডিকেল")) {
        styleInstructions = `
🏥 মেডিকেল ভর্তি পরীক্ষার প্রশ্ন স্টাইল:
- বাংলাদেশের মেডিকেল ভর্তি পরীক্ষার মানের প্রশ্ন তৈরি করুন
- জীববিজ্ঞান, রসায়ন, পদার্থবিজ্ঞানে গুরুত্ব দিন
- ক্লিনিক্যাল প্রয়োগ সম্পর্কিত প্রশ্ন রাখুন
- প্রশ্নগুলো analytical ও application-based হতে হবে`;
      } else if (styleLower.includes("engineering") || styleLower.includes("ইঞ্জিনিয়ারিং") || styleLower.includes("buet") || styleLower.includes("বুয়েট")) {
        styleInstructions = `
🔧 ইঞ্জিনিয়ারিং ভর্তি পরীক্ষার প্রশ্ন স্টাইল:
- বুয়েট, কুয়েট, রুয়েট ভর্তি পরীক্ষার মানের প্রশ্ন তৈরি করুন
- গণিত ও পদার্থবিজ্ঞানে বেশি গুরুত্ব দিন
- সমস্যা সমাধান ও numerical analysis প্রশ্ন রাখুন
- প্রশ্নগুলো challenging হতে হবে`;
      } else if (styleLower.includes("ssc") || styleLower.includes("এসএসসি")) {
        styleInstructions = `
📚 SSC পরীক্ষার প্রশ্ন স্টাইল:
- বাংলাদেশের SSC বোর্ড পরীক্ষার মানসম্পন্ন প্রশ্ন তৈরি করুন
- SSC সিলেবাস অনুযায়ী প্রশ্ন হতে হবে
- মাধ্যমিক স্তরের শিক্ষার্থীদের জন্য উপযোগী`;
      } else {
        // Use the custom style text as-is
        styleInstructions = `
📝 প্রশ্নের বিশেষ স্টাইল: ${question_style}
- "${question_style}" স্টাইলে প্রশ্ন তৈরি করুন
- এই ধরনের পরীক্ষার মানসম্পন্ন প্রশ্ন তৈরি করুন`;
      }
    }

    // Build reference content instruction
    let referenceInstruction = "";
    if (referenceContent) {
      referenceInstruction = `
📚 রেফারেন্স কন্টেন্ট:
নিচের তথ্য থেকে প্রশ্ন তৈরি করুন:
---
${referenceContent.slice(0, 3000)}
---
এই রেফারেন্স অনুযায়ী প্রশ্ন তৈরি করুন।`;
    }

    // Enhanced math/physics instructions
    let mathPhysicsInstructions = "";
    if (isMathPhysics) {
      mathPhysicsInstructions = `
🔢 গণিত/পদার্থবিজ্ঞান বিশেষ নির্দেশনা:
- প্রতিটি প্রশ্নে অবশ্যই গাণিতিক সমীকরণ, সূত্র, বা গণনা থাকতে হবে
- শুধু থিওরি প্রশ্ন দেবেন না, calculation-based প্রশ্ন দিন
- সংখ্যা, সূত্র প্রয়োগ, এবং সমস্যা সমাধান প্রশ্ন দিন
- প্রশ্নে numerical value দিন যাতে শিক্ষার্থীদের হিসাব করতে হয়
- অপশনগুলোতে সঠিক numerical answer দিন`;
    }

    // Quality control instructions
    const qualityInstructions = `
⚠️ গুরুত্বপূর্ণ কোয়ালিটি নির্দেশনা:
1. প্রতিটি প্রশ্ন UNIQUE হতে হবে - একই ধারণার প্রশ্ন বারবার করবেন না
2. অর্থহীন বা dummy প্রশ্ন দেবেন না
3. প্রশ্নগুলো শিক্ষামূলক ও মানসম্পন্ন হতে হবে
4. সঠিক উত্তর যাচাই করে দিন - ভুল উত্তর গ্রহণযোগ্য নয়
5. ব্যাখ্যা বিস্তারিত ও সঠিক হতে হবে
6. অপশনগুলো একে অপরের থেকে স্পষ্টভাবে আলাদা হতে হবে
7. সহজে অনুমান করা যায় এমন প্রশ্ন দেবেন না
8. বাস্তব জ্ঞান ও বোঝাপড়া যাচাই করে এমন প্রশ্ন দিন`;

    const latexGuidance = isMathPhysics
      ? `\n\n📐 LaTeX (সংক্ষিপ্ত নির্দেশনা):\n- সব সূত্র/সমীকরণ $...$ এর মধ্যে দিন\n- ভগ্নাংশ: $\\frac{a}{b}$, ত্বরণ: $a=\\frac{dv}{dt}$, বেগ: $v=u+at$\n- এক্সপোনেন্ট: $x^2$, বর্গমূল: $\\sqrt{x}$\n`
      : "";

    // Build the full prompt (keep concise to avoid truncation)
    const fullPrompt = `আপনি একজন অভিজ্ঞ বাংলা শিক্ষা বিশেষজ্ঞ এবং প্রশ্নপত্র প্রণেতা। নিচের তথ্য অনুযায়ী ${count}টি মানসম্মত বহুনির্বাচনী প্রশ্ন তৈরি করুন:

বিষয়বস্তু/টপিক: ${topic}
কঠিনতা: ${difficultyBn}
${subject_name ? `বিষয়: ${subject_name}` : ""}
${styleInstructions}
${mathPhysicsInstructions}
${referenceInstruction}

প্রতিটি প্রশ্নের জন্য নিম্নলিখিত JSON ফরম্যাট ব্যবহার করুন:
{
  "question_text": "প্রশ্নের টেক্সট এখানে লিখুন",
  "options": {
    "a": "বিকল্প ক",
    "b": "বিকল্প খ",
    "c": "বিকল্প গ",
    "d": "বিকল্প ঘ"
  },
  "correct_answer": "a",
  "explanation": "২-৪ লাইনে সঠিক উত্তরের ব্যাখ্যা"
}

${qualityInstructions}

${latexGuidance}

🚫 যা করবেন না:
- একই প্রশ্ন ভিন্ন ভাষায় লিখবেন না
- অতিরিক্ত সহজ বা trivial প্রশ্ন দেবেন না
- ব্যাখ্যা ছাড়া প্রশ্ন দেবেন না
- ভুল উত্তর চিহ্নিত করবেন না

শুধুমাত্র JSON array আকারে উত্তর দিন, অন্য কোনো টেক্সট যোগ করবেন না:`;

    console.log(`Generating ${count} questions on topic: ${topic}, style: ${question_style}, using ${useCustomGemini ? "custom Gemini API" : "Lovable AI Gateway"}`);

    // For large count, use batch processing
    // Math/Physics outputs tend to be longer; keep batches smaller to avoid truncation.
    const batchSize = isMathPhysics ? 8 : 15;
    let allQuestions: GeneratedQuestion[] = [];
    const batches = Math.ceil(count / batchSize);

    for (let batch = 0; batch < batches; batch++) {
      const batchCount = Math.min(batchSize, count - (batch * batchSize));
      const batchPrompt = fullPrompt.replace(`${count}টি`, `${batchCount}টি`);
      
      console.log(`Processing batch ${batch + 1}/${batches} with ${batchCount} questions`);

      let aiResponse: Response;
      
      if (useCustomGemini) {
        const geminiUrl = `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${custom_api_key}`;
        
        aiResponse = await fetch(geminiUrl, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: batchPrompt }] }],
            generationConfig: {
              temperature: 0.8,
              topK: 40,
              topP: 0.95,
              maxOutputTokens: 8192,
            }
          }),
        });
      } else {
        aiResponse = await fetch("https://ai.gateway.lovable.dev/v1/chat/completions", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${LOVABLE_API_KEY}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            model: "google/gemini-2.5-flash",
            messages: [{ role: "user", content: batchPrompt }],
            temperature: 0.7,
            max_tokens: 16384,
          }),
        });
      }

      if (!aiResponse.ok) {
        const errorText = await aiResponse.text();
        console.error("AI API error:", aiResponse.status, errorText);
        
        if (useCustomGemini) {
          try {
            const errorJson = JSON.parse(errorText);
            const errorMessage = errorJson.error?.message || "Gemini API error";
            
            if (errorMessage.includes("quota") || errorMessage.includes("limit") || aiResponse.status === 429) {
              return new Response(JSON.stringify({ error: "Gemini API কোটা শেষ। Google AI Studio থেকে নতুন API Key তৈরি করুন।" }), {
                status: 429,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
              });
            }
            if (errorMessage.includes("API_KEY") || errorMessage.includes("invalid") || aiResponse.status === 400) {
              return new Response(JSON.stringify({ error: "Gemini API Key ভুল বা অবৈধ। সঠিক API Key দিন।" }), {
                status: 400,
                headers: { ...corsHeaders, "Content-Type": "application/json" },
              });
            }
          } catch (e) {
            // Parse error, continue with generic message
          }
        }
        
        if (aiResponse.status === 429) {
          return new Response(JSON.stringify({ error: "Rate limit exceeded. কিছুক্ষণ পর আবার চেষ্টা করুন।" }), {
            status: 429,
            headers: { ...corsHeaders, "Content-Type": "application/json" },
          });
        }
        
        // If we have some questions already, return them
        if (allQuestions.length > 0) {
          console.log(`Partial success: got ${allQuestions.length} questions before error`);
          break;
        }
        
        return new Response(JSON.stringify({ error: "AI generation failed" }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      const aiData = await aiResponse.json();
      
      let content: string;
      if (useCustomGemini) {
        content = aiData.candidates?.[0]?.content?.parts?.[0]?.text || "";
      } else {
        content = aiData.choices?.[0]?.message?.content || "";
      }

      if (!content) {
        console.log(`Batch ${batch + 1} returned no content`);
        continue;
      }

      // Parse the JSON response with robust error handling
      try {
        let cleanContent = content.trim();
        if (cleanContent.startsWith("```json")) cleanContent = cleanContent.slice(7);
        if (cleanContent.startsWith("```")) cleanContent = cleanContent.slice(3);
        if (cleanContent.endsWith("```")) cleanContent = cleanContent.slice(0, -3);
        cleanContent = cleanContent.trim();

        // First try normal JSON parse
        let parsed: any = null;
        try {
          parsed = JSON.parse(cleanContent);
        } catch {
          // salvage: extract complete objects from possibly-truncated array
          parsed = extractJsonObjectsFromMaybeArray(cleanContent);
        }

        const arr = Array.isArray(parsed) ? parsed : [];
        const valid = arr.filter(isValidGeneratedQuestion);
        console.log(`Batch ${batch + 1}: received ${arr.length}, valid ${valid.length}`);
        allQuestions = allQuestions.concat(valid);
      } catch (parseError) {
        console.error(`Failed to parse batch ${batch + 1}:`, content.slice(0, 500));
        continue;
      }

      // Small delay between batches to avoid rate limiting
      if (batch < batches - 1) {
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }

    if (allQuestions.length === 0) {
      return new Response(JSON.stringify({ error: "No valid questions generated" }), {
        status: 500,
        headers: { ...corsHeaders, "Content-Type": "application/json" },
      });
    }

    // Remove duplicates based on question text similarity
    const uniqueQuestions: GeneratedQuestion[] = [];
    const seenQuestions = new Set<string>();
    
    for (const q of allQuestions) {
      const normalized = q.question_text.toLowerCase().replace(/\s+/g, " ").trim();
      if (!seenQuestions.has(normalized)) {
        seenQuestions.add(normalized);
        uniqueQuestions.push(q);
      }
    }

    console.log(`Generated ${allQuestions.length} questions, ${uniqueQuestions.length} unique after dedup`);

    // Save to database if requested
    let savedCount = 0;
    if (save_to_db) {
      const containsLatex = (text: string): boolean => {
        return /\$[^$]+\$|\\(frac|sqrt|lim|sum|prod|int|sin|cos|tan|log|ln|alpha|beta|gamma|delta|theta|pi|sigma|omega|infty|pm|times|div|leq|geq|neq|to|rightarrow|leftarrow)/.test(text);
      };

      const questionsToInsert = uniqueQuestions.map((q) => {
        const hasLatex = containsLatex(q.question_text) || 
                         containsLatex(q.options.a) || 
                         containsLatex(q.options.b) || 
                         containsLatex(q.options.c) || 
                         containsLatex(q.options.d) || 
                         (q.explanation && containsLatex(q.explanation));
        
        return {
          question_text: q.question_text,
          options: q.options,
          correct_answer: q.correct_answer,
          explanation: q.explanation,
          subject_id,
          paper_id: paper_id || null,
          unit_id: unit_id || null,
          difficulty,
          question_type: "mcq",
          is_latex: hasLatex,
          created_by: userId,
        };
      });

      const { data: insertedData, error: insertError } = await supabase
        .from("questions")
        .insert(questionsToInsert)
        .select("id");

      if (insertError) {
        console.error("Failed to save questions:", insertError);
        return new Response(JSON.stringify({ 
          error: "Questions generated but failed to save", 
          questions: uniqueQuestions,
          saveError: insertError.message 
        }), {
          status: 500,
          headers: { ...corsHeaders, "Content-Type": "application/json" },
        });
      }

      savedCount = insertedData?.length || 0;

      // Save to question_bank_types junction table if types are specified
      if (question_bank_type_ids.length > 0 && insertedData && insertedData.length > 0) {
        const junctionRecords = [];
        for (const question of insertedData) {
          for (const typeId of question_bank_type_ids) {
            junctionRecords.push({
              question_id: question.id,
              question_bank_type_id: typeId,
            });
          }
        }

        if (junctionRecords.length > 0) {
          const { error: junctionError } = await supabase
            .from("question_question_bank_types")
            .insert(junctionRecords);

          if (junctionError) {
            console.error("Failed to save question bank type links:", junctionError);
          } else {
            console.log(`Saved ${junctionRecords.length} question bank type links`);
          }
        }
      }
    }

    return new Response(JSON.stringify({ 
      success: true,
      questions: uniqueQuestions,
      generated_count: uniqueQuestions.length,
      saved_count: savedCount,
    }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });

  } catch (error) {
    console.error("Error:", error);
    return new Response(JSON.stringify({ error: error instanceof Error ? error.message : "Unknown error" }), {
      status: 500,
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    });
  }
});
