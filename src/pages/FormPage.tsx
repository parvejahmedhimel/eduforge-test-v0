import { useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import * as z from "zod";
import Layout from "@/components/layout/Layout";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Form } from "@/components/ui/form";
import { toast } from "sonner";
import { useFormBySlug, useSubmitFormResponse } from "@/hooks/useForms";
import { useAuth } from "@/hooks/useAuth";
import { FormFieldRenderer } from "@/components/forms/FormFieldRenderer";
import { CheckCircle, Loader2 } from "lucide-react";

const FormPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, loading: authLoading } = useAuth();
  const { data: formData, isLoading } = useFormBySlug(slug || "");
  const submitResponse = useSubmitFormResponse();
  const [submitted, setSubmitted] = useState(false);

  // Build dynamic schema based on form fields
  const buildSchema = () => {
    if (!formData?.form_fields) return z.object({});

    const shape: Record<string, z.ZodTypeAny> = {};

    formData.form_fields.forEach((field) => {
      let fieldSchema: z.ZodTypeAny;

      switch (field.field_type) {
        case "email":
          fieldSchema = z.string().email("সঠিক ইমেইল দিন");
          break;
        case "phone":
          fieldSchema = z.string().min(11, "সঠিক ফোন নম্বর দিন");
          break;
        case "number":
          fieldSchema = z.coerce.number();
          break;
        case "checkbox":
          fieldSchema = z.array(z.string());
          break;
        default:
          fieldSchema = z.string();
      }

      if (field.is_required) {
        if (field.field_type === "checkbox") {
          fieldSchema = z.array(z.string()).min(1, "অন্তত একটি অপশন বাছাই করুন");
        } else {
          fieldSchema = fieldSchema.refine((val) => val !== "" && val !== undefined, {
            message: "এই ফিল্ডটি আবশ্যক",
          });
        }
      } else {
        fieldSchema = fieldSchema.optional();
      }

      shape[field.id] = fieldSchema;
    });

    return z.object(shape);
  };

  const schema = buildSchema();
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: formData?.form_fields?.reduce((acc, field) => {
      acc[field.id] = field.field_type === "checkbox" ? [] : "";
      return acc;
    }, {} as Record<string, any>) || {},
  });

  const onSubmit = async (data: Record<string, any>) => {
    if (!formData) return;

    try {
      await submitResponse.mutateAsync({
        formId: formData.id,
        responseData: data,
      });
      setSubmitted(true);
      toast.success("ফর্ম সাবমিট হয়েছে!");
    } catch (error: any) {
      toast.error(error.message || "ত্রুটি হয়েছে");
    }
  };

  if (isLoading || authLoading) {
    return (
      <Layout>
        <div className="container max-w-2xl py-8 flex justify-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
        </div>
      </Layout>
    );
  }

  if (!formData) {
    return (
      <Layout>
        <div className="container max-w-2xl py-8">
          <Card>
            <CardContent className="py-12 text-center">
              <h2 className="text-xl font-semibold mb-2">ফর্ম পাওয়া যায়নি</h2>
              <p className="text-muted-foreground mb-4">এই লিংকে কোনো ফর্ম নেই।</p>
              <Button onClick={() => navigate("/")}>হোমে যান</Button>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  if (!formData.is_active) {
    return (
      <Layout>
        <div className="container max-w-2xl py-8">
          <Card>
            <CardContent className="py-12 text-center">
              <h2 className="text-xl font-semibold mb-2">ফর্ম বন্ধ আছে</h2>
              <p className="text-muted-foreground">এই ফর্মটি বর্তমানে সাবমিশনের জন্য বন্ধ।</p>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  if (formData.is_private && !user) {
    return (
      <Layout>
        <div className="container max-w-2xl py-8">
          <Card>
            <CardContent className="py-12 text-center">
              <h2 className="text-xl font-semibold mb-2">লগইন প্রয়োজন</h2>
              <p className="text-muted-foreground mb-4">এই ফর্ম সাবমিট করতে লগইন করুন।</p>
              <Button onClick={() => navigate(`/login?redirect=/forms/${slug}`)}>
                লগইন করুন
              </Button>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  if (submitted) {
    return (
      <Layout>
        <div className="container max-w-2xl py-8">
          <Card>
            <CardContent className="py-12 text-center">
              <CheckCircle className="h-16 w-16 text-emerald-500 mx-auto mb-4" />
              <h2 className="text-xl font-semibold mb-2">ধন্যবাদ!</h2>
              <p className="text-muted-foreground mb-4">আপনার রেসপন্স সফলভাবে জমা হয়েছে।</p>
              <Button variant="outline" onClick={() => navigate("/")}>
                হোমে যান
              </Button>
            </CardContent>
          </Card>
        </div>
      </Layout>
    );
  }

  return (
    <Layout>
      <div className="container max-w-2xl py-8">
        <Card>
          <CardHeader>
            <CardTitle>{formData.title}</CardTitle>
            {formData.description && (
              <CardDescription>{formData.description}</CardDescription>
            )}
          </CardHeader>
          <CardContent>
            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
                {formData.form_fields.map((field) => (
                  <FormFieldRenderer
                    key={field.id}
                    field={field}
                    control={form.control}
                  />
                ))}
                <Button
                  type="submit"
                  className="w-full"
                  disabled={submitResponse.isPending}
                >
                  {submitResponse.isPending ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      সাবমিট হচ্ছে...
                    </>
                  ) : (
                    "সাবমিট করুন"
                  )}
                </Button>
              </form>
            </Form>
          </CardContent>
        </Card>
      </div>
    </Layout>
  );
};

export default FormPage;
