import Layout from "@/components/layout/Layout";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Mail, Phone, MapPin, MessageCircle, Facebook, Youtube, Instagram, Github, Linkedin } from "lucide-react";
import { useSiteSettings, SocialLink } from "@/hooks/useSiteSettings";

// Twitter/X Icon
const TwitterIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/>
  </svg>
);

// Telegram Icon
const TelegramIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z"/>
  </svg>
);

// TikTok Icon
const TikTokIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z"/>
  </svg>
);

// Discord Icon
const DiscordIcon = ({ className }: { className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" fill="currentColor">
    <path d="M20.317 4.37a19.791 19.791 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.736 19.736 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.057 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028 14.09 14.09 0 0 0 1.226-1.994.076.076 0 0 0-.041-.106 13.107 13.107 0 0 1-1.872-.892.077.077 0 0 1-.008-.128 10.2 10.2 0 0 0 .372-.292.074.074 0 0 1 .077-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.01c.12.098.246.198.373.292a.077.077 0 0 1-.006.127 12.299 12.299 0 0 1-1.873.892.077.077 0 0 0-.041.107c.36.698.772 1.362 1.225 1.993a.076.076 0 0 0 .084.028 19.839 19.839 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.956-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.419 2.157-2.419 1.21 0 2.176 1.096 2.157 2.42 0 1.333-.946 2.418-2.157 2.418z"/>
  </svg>
);

// Get icon component by name
const getSocialIcon = (iconName: string) => {
  const icons: Record<string, React.ComponentType<{ className?: string }>> = {
    facebook: Facebook,
    youtube: Youtube,
    instagram: Instagram,
    telegram: TelegramIcon,
    twitter: TwitterIcon,
    tiktok: TikTokIcon,
    linkedin: Linkedin,
    whatsapp: MessageCircle,
    discord: DiscordIcon,
    github: Github,
  };
  return icons[iconName.toLowerCase()] || MessageCircle;
};

const Contact = () => {
  const { settings } = useSiteSettings();
  const { contact } = settings;

  // Build contact methods dynamically based on available data
  const contactMethods = [
    {
      icon: Phone,
      title: "ফোন",
      value: contact.phone,
      action: `tel:${contact.phone.replace(/\s/g, '')}`,
      buttonText: "কল করুন",
      show: !!contact.phone
    },
    {
      icon: Mail,
      title: "ইমেইল",
      value: contact.email,
      action: `mailto:${contact.email}`,
      buttonText: "ইমেইল করুন",
      show: !!contact.email
    },
    {
      icon: MessageCircle,
      title: "WhatsApp",
      value: contact.whatsapp,
      action: `https://wa.me/${contact.whatsapp?.replace(/[^\d]/g, '')}`,
      buttonText: "মেসেজ করুন",
      show: !!contact.whatsapp
    }
  ].filter(method => method.show);

  const socialLinks = contact.social_links || [];

  return (
    <Layout>
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <Card>
          <CardHeader className="text-center">
            <div className="mx-auto w-16 h-16 rounded-2xl bg-primary/10 flex items-center justify-center mb-4">
              <Mail className="w-8 h-8 text-primary" />
            </div>
            <CardTitle className="text-2xl md:text-3xl">যোগাযোগ করুন</CardTitle>
            <p className="text-muted-foreground">আমরা আপনাকে সাহায্য করতে প্রস্তুত</p>
          </CardHeader>
          <CardContent className="space-y-8">
            {contactMethods.length > 0 && (
              <div className={`grid grid-cols-1 ${contactMethods.length === 2 ? 'sm:grid-cols-2' : 'sm:grid-cols-2 lg:grid-cols-3'} gap-4`}>
                {contactMethods.map((method, index) => (
                  <Card key={index} className="text-center border-border/50">
                    <CardContent className="pt-6">
                      <div className="mx-auto w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                        <method.icon className="w-6 h-6 text-primary" />
                      </div>
                      <h3 className="font-semibold mb-1">{method.title}</h3>
                      <p className="text-sm text-muted-foreground mb-4 truncate">{method.value}</p>
                      <Button 
                        variant="outline" 
                        size="sm" 
                        className="w-full"
                        onClick={() => window.open(method.action, "_blank")}
                      >
                        {method.buttonText}
                      </Button>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}

            {socialLinks.length > 0 && (
              <section className="bg-muted/30 rounded-2xl p-6 text-center">
                <h3 className="font-semibold mb-4">সোশ্যাল মিডিয়া</h3>
                <div className="flex flex-wrap justify-center gap-3">
                  {socialLinks.map((social) => {
                    const IconComponent = getSocialIcon(social.icon);
                    return (
                      <Button
                        key={social.id}
                        variant="outline"
                        size="lg"
                        className="gap-2"
                        onClick={() => window.open(social.url, "_blank")}
                      >
                        <IconComponent className="w-5 h-5" />
                        {social.name}
                      </Button>
                    );
                  })}
                </div>
              </section>
            )}

            {contact.address && (
              <section className="text-center">
                <div className="inline-flex items-center gap-2 text-muted-foreground">
                  <MapPin className="w-4 h-4" />
                  <span className="text-sm">{contact.address}</span>
                </div>
              </section>
            )}
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default Contact;