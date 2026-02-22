import { jsPDF } from "jspdf";

interface CertificateData {
  studentName: string;
  courseName: string;
  completionDate: string;
  certificateId: string;
  siteName?: string;
  logoUrl?: string;
}

// Convert image URL to base64
const getBase64FromUrl = async (url: string): Promise<string | null> => {
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch (error) {
    console.error("Error loading image:", error);
    return null;
  }
};

export const generateCertificate = async (data: CertificateData): Promise<void> => {
  const { studentName, courseName, completionDate, certificateId, siteName = "SolveSphere", logoUrl } = data;
  
  // Create landscape A4 PDF
  const doc = new jsPDF({
    orientation: "landscape",
    unit: "mm",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();

  // Background - Rich dark gradient effect
  doc.setFillColor(15, 23, 42); // slate-900
  doc.rect(0, 0, pageWidth, pageHeight, "F");
  
  // Subtle pattern overlay (dots)
  doc.setFillColor(30, 41, 59); // slate-800
  for (let x = 0; x < pageWidth; x += 20) {
    for (let y = 0; y < pageHeight; y += 20) {
      doc.circle(x, y, 0.5, "F");
    }
  }

  // Outer golden border
  doc.setDrawColor(212, 175, 55); // Gold
  doc.setLineWidth(3);
  doc.rect(8, 8, pageWidth - 16, pageHeight - 16);

  // Inner decorative border
  doc.setDrawColor(16, 185, 129); // Emerald
  doc.setLineWidth(1.5);
  doc.rect(14, 14, pageWidth - 28, pageHeight - 28);

  // Inner-most subtle border
  doc.setDrawColor(45, 55, 72); // slate-700
  doc.setLineWidth(0.5);
  doc.rect(18, 18, pageWidth - 36, pageHeight - 36);

  // Corner ornaments - Top Left
  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(2);
  doc.line(14, 30, 14, 14);
  doc.line(14, 14, 30, 14);
  doc.setFillColor(212, 175, 55);
  doc.circle(14, 14, 2, "F");

  // Top Right
  doc.line(pageWidth - 14, 30, pageWidth - 14, 14);
  doc.line(pageWidth - 14, 14, pageWidth - 30, 14);
  doc.circle(pageWidth - 14, 14, 2, "F");

  // Bottom Left
  doc.line(14, pageHeight - 30, 14, pageHeight - 14);
  doc.line(14, pageHeight - 14, 30, pageHeight - 14);
  doc.circle(14, pageHeight - 14, 2, "F");

  // Bottom Right
  doc.line(pageWidth - 14, pageHeight - 30, pageWidth - 14, pageHeight - 14);
  doc.line(pageWidth - 14, pageHeight - 14, pageWidth - 30, pageHeight - 14);
  doc.circle(pageWidth - 14, pageHeight - 14, 2, "F");

  // Try to add logo
  let logoAdded = false;
  if (logoUrl) {
    try {
      const logoBase64 = await getBase64FromUrl(logoUrl);
      if (logoBase64) {
        doc.addImage(logoBase64, "PNG", pageWidth / 2 - 12, 25, 24, 24);
        logoAdded = true;
      }
    } catch (e) {
      console.log("Could not load logo:", e);
    }
  }

  // Site name below logo (or at top if no logo)
  doc.setFontSize(14);
  doc.setTextColor(148, 163, 184); // slate-400
  doc.setFont("helvetica", "bold");
  doc.text(siteName.toUpperCase(), pageWidth / 2, logoAdded ? 55 : 38, { align: "center" });

  // Decorative line
  doc.setDrawColor(212, 175, 55);
  doc.setLineWidth(0.8);
  const lineY = logoAdded ? 60 : 43;
  doc.line(pageWidth / 2 - 40, lineY, pageWidth / 2 + 40, lineY);

  // Certificate Title
  doc.setFontSize(48);
  doc.setTextColor(212, 175, 55); // Gold
  doc.setFont("helvetica", "bold");
  doc.text("CERTIFICATE", pageWidth / 2, logoAdded ? 78 : 63, { align: "center" });

  // Subtitle
  doc.setFontSize(16);
  doc.setTextColor(148, 163, 184);
  doc.setFont("helvetica", "normal");
  doc.text("OF COMPLETION", pageWidth / 2, logoAdded ? 88 : 73, { align: "center" });

  // "This is to certify that" text
  doc.setFontSize(12);
  doc.setTextColor(148, 163, 184);
  doc.text("This is to certify that", pageWidth / 2, logoAdded ? 102 : 90, { align: "center" });

  // Student Name - Big and prominent
  doc.setFontSize(36);
  doc.setTextColor(255, 255, 255);
  doc.setFont("helvetica", "bold");
  const nameY = logoAdded ? 118 : 108;
  doc.text(studentName, pageWidth / 2, nameY, { align: "center" });

  // Decorative line under name
  doc.setDrawColor(16, 185, 129); // Emerald
  doc.setLineWidth(1);
  doc.line(pageWidth / 2 - 70, nameY + 5, pageWidth / 2 + 70, nameY + 5);

  // "has successfully completed" text
  doc.setFontSize(12);
  doc.setTextColor(148, 163, 184);
  doc.setFont("helvetica", "normal");
  doc.text("has successfully completed the course", pageWidth / 2, nameY + 18, { align: "center" });

  // Course Name
  doc.setFontSize(26);
  doc.setTextColor(16, 185, 129); // Emerald
  doc.setFont("helvetica", "bold");
  doc.text(`"${courseName}"`, pageWidth / 2, nameY + 34, { align: "center" });

  // Completion Date - using English format to avoid font issues
  doc.setFontSize(11);
  doc.setTextColor(148, 163, 184);
  doc.setFont("helvetica", "normal");
  // Format date in English
  const dateObj = new Date(completionDate);
  const formattedDate = dateObj.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric"
  });
  doc.text(`Completed on: ${formattedDate}`, pageWidth / 2, nameY + 48, { align: "center" });

  // Certificate ID at bottom with badge style (moved up since no signature area)

  // Certificate ID at bottom with badge style
  doc.setFillColor(45, 55, 72);
  const idBoxWidth = 100;
  doc.roundedRect(pageWidth / 2 - idBoxWidth / 2, pageHeight - 28, idBoxWidth, 14, 2, 2, "F");
  
  doc.setFontSize(8);
  doc.setTextColor(148, 163, 184);
  doc.text("Certificate ID", pageWidth / 2, pageHeight - 22, { align: "center" });
  doc.setFontSize(9);
  doc.setTextColor(212, 175, 55);
  doc.setFont("helvetica", "bold");
  doc.text(certificateId, pageWidth / 2, pageHeight - 17, { align: "center" });

  // Download the PDF
  doc.save(`${siteName}_Certificate_${certificateId}.pdf`);
};

export const generateCertificateId = (): string => {
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `CERT-${timestamp}-${random}`;
};
