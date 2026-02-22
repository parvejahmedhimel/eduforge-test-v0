import Layout from "@/components/layout/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { 
  ShoppingCart, 
  CreditCard, 
  Send, 
  FileText, 
  Clock, 
  CheckCircle,
  ArrowRight,
  Smartphone,
  Copy,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const HowToBuy = () => {
  const steps = [
    {
      icon: ShoppingCart,
      title: "কোর্স নির্বাচন করুন",
      description: "আমাদের কোর্স পেজ থেকে আপনার পছন্দের কোর্সটি নির্বাচন করুন এবং 'এখনই কিনুন' বাটনে ক্লিক করুন।",
    },
    {
      icon: CreditCard,
      title: "পেমেন্ট মেথড বাছাই করুন",
      description: "bKash, Nagad, বা Rocket থেকে আপনার সুবিধামত পেমেন্ট মেথড নির্বাচন করুন।",
    },
    {
      icon: Smartphone,
      title: "নম্বরে পেমেন্ট করুন",
      description: "প্রদর্শিত নম্বরে কোর্সের মূল্য পাঠান। সেন্ড মানি/পেমেন্ট টাইপ অনুসরণ করুন।",
    },
    {
      icon: FileText,
      title: "ট্রানজেকশন আইডি দিন",
      description: "পেমেন্টের পর প্রাপ্ত Transaction ID এবং সেন্ডার নম্বর ফর্মে সাবমিট করুন।",
    },
    {
      icon: Clock,
      title: "ভেরিফিকেশনের জন্য অপেক্ষা করুন",
      description: "আমাদের টিম আপনার পেমেন্ট ভেরিফাই করবে। সাধারণত ১-২ ঘণ্টার মধ্যে সম্পন্ন হয়।",
    },
    {
      icon: CheckCircle,
      title: "কোর্স অ্যাক্সেস পান",
      description: "ভেরিফিকেশন সম্পন্ন হলে আপনি কোর্স এবং সকল পরীক্ষায় অ্যাক্সেস পাবেন!",
    },
  ];

  const paymentMethods = [
    { name: "bKash", color: "bg-pink-500" },
    { name: "Nagad", color: "bg-orange-500" },
    { name: "Rocket", color: "bg-purple-500" },
  ];

  const faqs = [
    {
      question: "পেমেন্ট করার পর কতক্ষণে অ্যাক্সেস পাবো?",
      answer: "সাধারণত ১-২ ঘণ্টার মধ্যে আপনার পেমেন্ট ভেরিফাই করা হয়। ব্যস্ত সময়ে ৬ ঘণ্টা পর্যন্ত লাগতে পারে।",
    },
    {
      question: "ভুল Transaction ID দিলে কি হবে?",
      answer: "যদি ভুল Transaction ID দেন, আমাদের টিম পেমেন্ট ভেরিফাই করতে পারবে না। সঠিক তথ্য দিয়ে আবার সাবমিট করুন।",
    },
    {
      question: "একই Transaction ID দুইবার ব্যবহার করা যাবে?",
      answer: "না, প্রতিটি Transaction ID অনন্য এবং শুধুমাত্র একবার ব্যবহার করা যায়।",
    },
    {
      question: "পেমেন্ট রিজেক্ট হলে কি করবো?",
      answer: "যদি পেমেন্ট রিজেক্ট হয়, আমাদের সাপোর্টে যোগাযোগ করুন। আমরা সাহায্য করবো।",
    },
  ];

  return (
    <Layout>
      <div className="min-h-screen py-8 md:py-12 pb-20 md:pb-12">
        <div className="container mx-auto px-4">
          {/* Header */}
          <div className="text-center mb-12">
            <Badge variant="secondary" className="mb-4">
              <CreditCard className="w-4 h-4 mr-2" />
              পেমেন্ট গাইড
            </Badge>
            <h1 className="text-4xl md:text-5xl font-bold mb-4">
              কিভাবে <span className="gradient-text">কোর্স কিনবেন</span>?
            </h1>
            <p className="text-muted-foreground max-w-2xl mx-auto">
              সহজ ৬টি ধাপে আপনার পছন্দের কোর্সটি কিনুন এবং শেখা শুরু করুন
            </p>
          </div>

          {/* Payment Methods */}
          <div className="flex justify-center gap-4 mb-12">
            {paymentMethods.map((method) => (
              <Badge
                key={method.name}
                className={`${method.color} text-white px-4 py-2 text-sm`}
              >
                {method.name}
              </Badge>
            ))}
          </div>

          {/* Steps */}
          <div className="max-w-4xl mx-auto mb-16">
            <div className="relative">
              {/* Connecting line */}
              <div className="absolute left-8 top-12 bottom-12 w-0.5 bg-gradient-to-b from-primary via-primary to-transparent hidden md:block" />

              <div className="space-y-8">
                {steps.map((step, index) => (
                  <div
                    key={index}
                    className="relative flex gap-6 items-start animate-fade-in"
                    style={{ animationDelay: `${index * 0.1}s` }}
                  >
                    {/* Icon */}
                    <div className="relative z-10 flex-shrink-0 w-16 h-16 rounded-xl bg-gradient-primary flex items-center justify-center">
                      <step.icon className="w-7 h-7 text-primary-foreground" />
                    </div>

                    {/* Content */}
                    <Card className="flex-1">
                      <CardContent className="p-6">
                        <div className="flex items-center gap-3 mb-2">
                          <Badge variant="secondary" className="text-xs">
                            ধাপ {index + 1}
                          </Badge>
                          <h3 className="text-lg font-semibold">{step.title}</h3>
                        </div>
                        <p className="text-muted-foreground">{step.description}</p>
                      </CardContent>
                    </Card>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* FAQs */}
          <div className="max-w-3xl mx-auto mb-16">
            <h2 className="text-2xl font-bold text-center mb-8">
              সচরাচর জিজ্ঞাসা
            </h2>
            <div className="space-y-4">
              {faqs.map((faq, index) => (
                <Card key={index}>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-base">{faq.question}</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-muted-foreground text-sm">{faq.answer}</p>
                  </CardContent>
                </Card>
              ))}
            </div>
          </div>

          {/* CTA */}
          <div className="text-center">
            <Link to="/courses">
              <Button size="lg" className="h-14 px-8 bg-gradient-primary hover:opacity-90">
                কোর্স দেখুন
                <ArrowRight className="ml-2 w-5 h-5" />
              </Button>
            </Link>
          </div>
        </div>
      </div>
    </Layout>
  );
};

export default HowToBuy;
