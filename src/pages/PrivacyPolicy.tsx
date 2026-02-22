import Layout from "@/components/layout/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Shield } from "lucide-react";

const PrivacyPolicy = () => {
  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
              <Shield className="w-8 h-8 text-primary" />
            </div>
            <CardTitle className="text-2xl md:text-3xl">গোপনীয়তা নীতি</CardTitle>
            <p className="text-muted-foreground">সর্বশেষ আপডেট: জানুয়ারি ২০২৬</p>
          </CardHeader>
          <CardContent className="prose prose-sm max-w-none space-y-6">
            <section>
              <h3 className="text-lg font-semibold mb-3">১. তথ্য সংগ্রহ</h3>
              <p className="text-muted-foreground leading-relaxed">
                আমরা আপনার নাম, ইমেইল, ফোন নম্বর এবং প্রোফাইল ছবি সংগ্রহ করি। এই তথ্যগুলো শুধুমাত্র আপনার অ্যাকাউন্ট পরিচালনা এবং সেবা প্রদানের জন্য ব্যবহার করা হয়।
              </p>
            </section>

            <section>
              <h3 className="text-lg font-semibold mb-3">২. তথ্য ব্যবহার</h3>
              <p className="text-muted-foreground leading-relaxed">
                আপনার তথ্য শুধুমাত্র নিম্নলিখিত উদ্দেশ্যে ব্যবহার করা হয়:
              </p>
              <ul className="list-disc list-inside text-muted-foreground space-y-1 mt-2">
                <li>আপনার অ্যাকাউন্ট পরিচালনা</li>
                <li>কোর্স ও পরীক্ষার অ্যাক্সেস প্রদান</li>
                <li>পেমেন্ট প্রক্রিয়াকরণ</li>
                <li>গুরুত্বপূর্ণ আপডেট পাঠানো</li>
              </ul>
            </section>

            <section>
              <h3 className="text-lg font-semibold mb-3">৩. তথ্য সুরক্ষা</h3>
              <p className="text-muted-foreground leading-relaxed">
                আমরা আপনার ব্যক্তিগত তথ্য সুরক্ষিত রাখতে সর্বাধুনিক এনক্রিপশন ও সিকিউরিটি মেজার ব্যবহার করি। আপনার পাসওয়ার্ড হ্যাশ করে সংরক্ষণ করা হয়।
              </p>
            </section>

            <section>
              <h3 className="text-lg font-semibold mb-3">৪. তৃতীয় পক্ষ</h3>
              <p className="text-muted-foreground leading-relaxed">
                আমরা আপনার তথ্য কোনো তৃতীয় পক্ষের কাছে বিক্রি বা শেয়ার করি না। শুধুমাত্র পেমেন্ট প্রসেসিংয়ের জন্য প্রয়োজনীয় তথ্য সংশ্লিষ্ট গেটওয়ের সাথে শেয়ার করা হয়।
              </p>
            </section>

            <section>
              <h3 className="text-lg font-semibold mb-3">৫. কুকিজ</h3>
              <p className="text-muted-foreground leading-relaxed">
                আমরা আপনার ব্রাউজিং অভিজ্ঞতা উন্নত করতে কুকিজ ব্যবহার করি। এটি আপনার লগইন সেশন মনে রাখতে সাহায্য করে।
              </p>
            </section>

            <section>
              <h3 className="text-lg font-semibold mb-3">৬. যোগাযোগ</h3>
              <p className="text-muted-foreground leading-relaxed">
                গোপনীয়তা সংক্রান্ত যেকোনো প্রশ্নের জন্য আমাদের সাথে যোগাযোগ করুন।
              </p>
            </section>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default PrivacyPolicy;
