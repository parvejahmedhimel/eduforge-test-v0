import Layout from "@/components/layout/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { FileText } from "lucide-react";

const TermsOfService = () => {
  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
              <FileText className="w-8 h-8 text-primary" />
            </div>
            <CardTitle className="text-2xl md:text-3xl">সেবার শর্তাবলী</CardTitle>
            <p className="text-muted-foreground">সর্বশেষ আপডেট: জানুয়ারি ২০২৬</p>
          </CardHeader>
          <CardContent className="prose prose-sm max-w-none space-y-6">
            <section>
              <h3 className="text-lg font-semibold mb-3">১. সেবার বিবরণ</h3>
              <p className="text-muted-foreground leading-relaxed">
                EduPlatform একটি অনলাইন শিক্ষা প্ল্যাটফর্ম যা বিভিন্ন কোর্স ও পরীক্ষার সুবিধা প্রদান করে। এই সেবা ব্যবহার করে আপনি আমাদের শর্তাবলী মেনে নিচ্ছেন।
              </p>
            </section>

            <section>
              <h3 className="text-lg font-semibold mb-3">২. অ্যাকাউন্ট</h3>
              <p className="text-muted-foreground leading-relaxed">
                আপনার অ্যাকাউন্টের নিরাপত্তা আপনার দায়িত্ব। আপনার পাসওয়ার্ড অন্য কারো সাথে শেয়ার করবেন না।
              </p>
            </section>

            <section>
              <h3 className="text-lg font-semibold mb-3">৩. পেমেন্ট ও রিফান্ড</h3>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>সকল পেমেন্ট বিকাশ, নগদ বা রকেটের মাধ্যমে করতে হবে</li>
                <li>পেমেন্ট ভেরিফাই হলে কোর্স অ্যাক্সেস দেওয়া হবে</li>
                <li>একবার কোর্স অ্যাক্সেস দেওয়া হলে রিফান্ড সম্ভব নয়</li>
              </ul>
            </section>

            <section>
              <h3 className="text-lg font-semibold mb-3">৪. কন্টেন্ট ব্যবহার</h3>
              <p className="text-muted-foreground leading-relaxed">
                আমাদের সকল কন্টেন্ট কপিরাইট দ্বারা সুরক্ষিত। কোনো কন্টেন্ট বিনা অনুমতিতে শেয়ার, বিক্রি বা পুনঃপ্রকাশ করা যাবে না।
              </p>
            </section>

            <section>
              <h3 className="text-lg font-semibold mb-3">৫. পরীক্ষার নিয়ম</h3>
              <ul className="list-disc list-inside text-muted-foreground space-y-1">
                <li>লাইভ পরীক্ষায় নির্ধারিত সময়ে অংশগ্রহণ করতে হবে</li>
                <li>পরীক্ষা চলাকালীন অসদুপায় অবলম্বন করলে অ্যাকাউন্ট ব্যান হতে পারে</li>
                <li>প্র্যাকটিস পরীক্ষা যেকোনো সময় দেওয়া যাবে</li>
              </ul>
            </section>

            <section>
              <h3 className="text-lg font-semibold mb-3">৬. অ্যাকাউন্ট বাতিল</h3>
              <p className="text-muted-foreground leading-relaxed">
                নিয়ম লঙ্ঘন করলে আমরা যেকোনো সময় আপনার অ্যাকাউন্ট স্থগিত বা বাতিল করতে পারি।
              </p>
            </section>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default TermsOfService;
