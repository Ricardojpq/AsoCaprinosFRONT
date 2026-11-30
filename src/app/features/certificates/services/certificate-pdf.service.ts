import { Injectable } from '@angular/core';
import html2canvas from 'html2canvas';
import jsPDF from 'jspdf';
import { PdfGeneratorService } from '@core/services/pdf-generator.service';

export interface CertificatePdf {
  blob: Blob;
  filename: string;
}

const PAGE_WIDTH_PX = 1123;
const PAGE_HEIGHT_PX = 794;
const PAGE_WIDTH_MM = 297;
const PAGE_HEIGHT_MM = 210;
const CAPTURE_SCALE = 2; // 192 ppp en A4
const JPEG_QUALITY = 0.85;
const LOGO_PX = 150 * CAPTURE_SCALE; // 150 px es el mayor tamaño del logo en la plantilla

/**
 * Genera el PDF del certificado con páginas JPEG comprimidas. El logo, que se repite en la marca de
 * agua, se reduce una sola vez al tamaño en que se imprime.
 */
@Injectable({ providedIn: 'root' })
export class CertificatePdfService extends PdfGeneratorService {
  private readonly smallLogos = new Map<string, Promise<string>>();

  override async generateCertificatePDFBlob(
    page1Element: HTMLElement,
    page2Element: HTMLElement,
    animalName: string = 'certificado',
    tipoRegistro?: string,
    siglaFinca?: string,
    idFinca?: string
  ): Promise<CertificatePdf> {
    const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });

    if (page1Element) {
      await this.addCertificatePage(pdf, page1Element);
    }
    if (page2Element && (page2Element.children.length > 0 || page2Element.textContent?.trim())) {
      pdf.addPage();
      await this.addCertificatePage(pdf, page2Element);
    }

    const filename =
      tipoRegistro && siglaFinca && idFinca
        ? `${tipoRegistro}-${siglaFinca}-${idFinca}.pdf`
        : `certificado_${animalName.replace(/\s+/g, '_').toLowerCase()}.pdf`;

    return { blob: pdf.output('blob'), filename };
  }

  /** Descarga un PDF ya generado, sin volver a capturar las páginas. */
  save({ blob, filename }: CertificatePdf): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 100);
  }

  private async addCertificatePage(pdf: jsPDF, element: HTMLElement): Promise<void> {
    await this['waitForImages'](element);

    const canvas = await html2canvas(element, {
      scale: CAPTURE_SCALE,
      useCORS: true,
      backgroundColor: '#ffffff',
      logging: false,
      width: PAGE_WIDTH_PX,
      height: PAGE_HEIGHT_PX,
      windowWidth: PAGE_WIDTH_PX,
      windowHeight: PAGE_HEIGHT_PX,
      // Clona solo el certificado y sus contenedores, no toda la pantalla
      ignoreElements: (node) =>
        document.body.contains(node) && !node.contains(element) && !element.contains(node),
      onclone: async (doc: Document, clone: HTMLElement) => {
        // html2canvas no interpreta color(): el fondo del tema puede venir de color-mix()
        doc.documentElement.style.background = doc.body.style.background = '#ffffff';
        Object.assign(clone.style, {
          color: '#000000',
          width: `${PAGE_WIDTH_PX}px`,
          height: `${PAGE_HEIGHT_PX}px`,
          position: 'relative',
          visibility: 'visible',
        });
        clone.querySelectorAll<HTMLElement>('*').forEach((child) => {
          if (child.style) {
            child.style.visibility = 'visible';
            this['convertOklchColors'](child);
            this['fixAlignment'](child);
          }
        });
        this['convertOklchColors'](clone);
        await this.useSmallLogos(clone);
      },
    });

    if (canvas.width === 0 || canvas.height === 0) {
      throw new Error('Canvas generado está vacío');
    }

    const image = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    pdf.addImage(image, 'JPEG', 0, 0, PAGE_WIDTH_MM, PAGE_HEIGHT_MM);
  }

  private async useSmallLogos(clone: HTMLElement): Promise<void> {
    for (const img of Array.from(clone.querySelectorAll('img'))) {
      img.src = await this.getSmallLogo(img.currentSrc || img.src);
      await img.decode().catch(() => undefined);
    }

    // html2canvas convierte el ::after de la marca de agua en un elemento propio
    for (const mark of Array.from(clone.querySelectorAll<HTMLElement>('html2canvaspseudoelement'))) {
      let background = mark.style.backgroundImage;
      const urls = new Set(Array.from(background.matchAll(/url\("([^"]+)"\)/g), (m) => m[1]));
      for (const url of urls) {
        background = background.replaceAll(`url("${url}")`, `url("${await this.getSmallLogo(url)}")`);
      }
      mark.style.backgroundImage = background;
    }
  }

  private getSmallLogo(src: string): Promise<string> {
    let small = this.smallLogos.get(src);
    if (!small) {
      small = this.shrink(src).catch(() => {
        this.smallLogos.delete(src);
        return src;
      });
      this.smallLogos.set(src, small);
    }
    return small;
  }

  private async shrink(src: string): Promise<string> {
    const image = new Image();
    image.src = src;
    await image.decode();

    const ratio = Math.min(1, LOGO_PX / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(image.naturalWidth * ratio);
    canvas.height = Math.round(image.naturalHeight * ratio);
    const context = canvas.getContext('2d');
    if (!context) {
      return src;
    }
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL('image/png');
  }
}
