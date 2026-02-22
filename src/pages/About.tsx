import Layout from "@/components/layout/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { GraduationCap, Target, Users, Award } from "lucide-react";

const About = () => {
  const features = [
    {
      icon: Target,
      title: "লক্ষ্য",
      description: "শিক্ষার্থীদের পরীক্ষার প্রস্তুতিতে সর্বোচ্চ সহায়তা প্রদান করা"
    },
    {
      icon: Users,
      title: "অভিজ্ঞ মেন্টর",
      description: "দক্ষ ও অভিজ্ঞ শিক্ষকদের দ্বারা তৈরি কন্টেন্ট"
    },
    {
      icon: Award,
      title: "সাফল্য",
      description: "হাজারো শিক্ষার্থীর সফল পরীক্ষার প্রস্তুতি"
    }
  ];

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto w-20 h-20 rounded-2xl bg-gradient-primary flex items-center justify-center mb-4 shadow-lg shadow-primary/25">
              <GraduationCap className="w-10 h-10 text-primary-foreground" />
            </div>
            <CardTitle className="text-2xl md:text-3xl">আমাদের সম্পর্কে</CardTitle>
            <p className="text-muted-foreground">EduPlatform - আপনার শিক্ষার সঙ্গী</p>
          </CardHeader>
          <CardContent className="space-y-8">
            <section className="text-center">
              <p className="text-muted-foreground leading-relaxed max-w-2xl mx-auto">
                EduPlatform হলো একটি অনলাইন শিক্ষা প্ল্যাটফর্ম যা শিক্ষার্থীদের বিভিন্ন প্রতিযোগিতামূলক পরীক্ষার জন্য প্রস্তুত করতে সাহায়তা করে। আমরা বিশ্বাস করি যে মানসম্মত শিক্ষা সবার জন্য সহজলভ্য হওয়া উচিত।
              </p>
            </section>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {features.map((feature, index) => (
                <Card key={index} className="text-center border-border/50">
                  <CardContent className="pt-6">
                    <div className="mx-auto w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                      <feature.icon className="w-6 h-6 text-primary" />
                    </div>
                    <h3 className="font-semibold mb-2">{feature.title}</h3>
                    <p className="text-sm text-muted-foreground">{feature.description}</p>
                  </CardContent>
                </Card>
              ))}
            </div>

            <section className="bg-muted/30 rounded-2xl p-6">
              <h3 className="text-lg font-semibold mb-4 text-center">আমাদের বৈশিষ্ট্য</h3>
              <ul className="space-y-3 max-w-md mx-auto">
                <li className="flex items-center justify-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-primary" />
                  <span className="text-muted-foreground">লাইভ ও প্র্যাকটিস পরীক্ষা</span>
                </li>
                <li className="flex items-center justify-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-primary" />
                  <span className="text-muted-foreground">বিস্তারিত ব্যাখ্যাসহ উত্তর</span>
                </li>
                <li className="flex items-center justify-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-primary" />
                  <span className="text-muted-foreground">মেরিট লিস্ট ও র‍্যাংকিং</span>
                </li>
                <li className="flex items-center justify-center gap-3">
                  <span className="w-2 h-2 rounded-full bg-primary" />
                  <span className="text-muted-foreground">মোবাইল ফ্রেন্ডলি অ্যাপ</span>
                </li>
              </ul>
            </section>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default About;
