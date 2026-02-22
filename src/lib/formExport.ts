import jsPDF from "jspdf";
import { FormWithFields, FormResponse } from "@/hooks/useForms";
import { format } from "date-fns";
import { bn } from "date-fns/locale";

// Export single response to PDF
export const exportResponseToPdf = (form: FormWithFields, response: FormResponse) => {
  const doc = new jsPDF();
  const data = response.response_data as Record<string, any>;
  
  // Title
  doc.setFontSize(18);
  doc.text(form.title, 20, 20);
  
  // Submission date
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(
    `Submitted: ${format(new Date(response.submitted_at!), "dd MMM yyyy, hh:mm a")}`,
    20,
    30
  );
  
  // Fields
  doc.setTextColor(0);
  let yPos = 45;
  
  form.form_fields.forEach((field) => {
    const value = data[field.id];
    const displayValue = Array.isArray(value) ? value.join(", ") : value || "-";
    
    doc.setFontSize(12);
    doc.setFont("helvetica", "bold");
    doc.text(field.label, 20, yPos);
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    
    // Handle long text with word wrap
    const lines = doc.splitTextToSize(String(displayValue), 170);
    doc.text(lines, 20, yPos + 6);
    
    yPos += 10 + lines.length * 5;
    
    // Add new page if needed
    if (yPos > 270) {
      doc.addPage();
      yPos = 20;
    }
  });
  
  doc.save(`${form.slug}-response-${response.id.slice(0, 8)}.pdf`);
};

// Export all responses to PDF
export const exportAllResponsesToPdf = (form: FormWithFields, responses: FormResponse[]) => {
  const doc = new jsPDF();
  
  responses.forEach((response, index) => {
    if (index > 0) doc.addPage();
    
    const data = response.response_data as Record<string, any>;
    
    // Title
    doc.setFontSize(16);
    doc.text(`${form.title} - Response ${index + 1}`, 20, 20);
    
    // Submission date
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(
      `Submitted: ${format(new Date(response.submitted_at!), "dd MMM yyyy, hh:mm a")}`,
      20,
      28
    );
    
    // Fields
    doc.setTextColor(0);
    let yPos = 40;
    
    form.form_fields.forEach((field) => {
      const value = data[field.id];
      const displayValue = Array.isArray(value) ? value.join(", ") : value || "-";
      
      doc.setFontSize(11);
      doc.setFont("helvetica", "bold");
      doc.text(field.label, 20, yPos);
      
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      
      const lines = doc.splitTextToSize(String(displayValue), 170);
      doc.text(lines, 20, yPos + 5);
      
      yPos += 8 + lines.length * 4;
      
      if (yPos > 270) {
        doc.addPage();
        yPos = 20;
      }
    });
  });
  
  doc.save(`${form.slug}-all-responses.pdf`);
};

// Export responses to CSV
export const exportResponsesToCsv = (form: FormWithFields, responses: FormResponse[]) => {
  const fields = form.form_fields;
  
  // Header row
  const headers = ["#", "Submitted At", ...fields.map((f) => f.label)];
  
  // Data rows
  const rows = responses.map((response, index) => {
    const data = response.response_data as Record<string, any>;
    return [
      index + 1,
      format(new Date(response.submitted_at!), "yyyy-MM-dd HH:mm:ss"),
      ...fields.map((field) => {
        const value = data[field.id];
        if (Array.isArray(value)) return value.join("; ");
        return value || "";
      }),
    ];
  });
  
  // Create CSV content
  const csvContent = [headers, ...rows]
    .map((row) =>
      row
        .map((cell) => {
          const cellStr = String(cell);
          // Escape quotes and wrap in quotes if contains comma or newline
          if (cellStr.includes(",") || cellStr.includes("\n") || cellStr.includes('"')) {
            return `"${cellStr.replace(/"/g, '""')}"`;
          }
          return cellStr;
        })
        .join(",")
    )
    .join("\n");
  
  // Add BOM for UTF-8 support (Bengali characters)
  const bom = "\uFEFF";
  const blob = new Blob([bom + csvContent], { type: "text/csv;charset=utf-8;" });
  
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = `${form.slug}-responses.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
};
