import { GoogleGenAI } from '@google/genai';
import { NextResponse } from 'next/server';

export const maxDuration = 60;

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(req: Request) {
  try {
    const { userPhoto, garmentPhotos } = await req.json();

    if (!userPhoto || !garmentPhotos || garmentPhotos.length === 0) {
      return NextResponse.json({ error: 'Falta la foto del usuario o las prendas' }, { status: 400 });
    }

    const parts: any[] = [
      {
        inlineData: {
          data: userPhoto.data,
          mimeType: userPhoto.mimeType,
        },
      },
    ];

    garmentPhotos.forEach((g: { data: string; mimeType: string }) => {
      parts.push({
        inlineData: {
          data: g.data,
          mimeType: g.mimeType,
        },
      });
    });

    parts.push(
      `Genera una fotografía realista de estudio de cuerpo completo basada estrictamente en las imágenes proporcionadas:
      - La PRIMERA imagen es el usuario: conserva exactamente su rostro, cabello, tono de piel, complexión física y pose natural.
      - Las SIGUIENTES imágenes son las prendas de vestir: viste a la persona con TODAS esas prendas exactas, respetando sus colores, estampados, cortes y texturas.
      Iluminación suave de estudio, fondo neutro minimalista, alta calidad fotorrealista.`
    );

    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-image',
      contents: parts,
      config: {
        responseModalities: ['IMAGE'],
      },
    });

    const candidate = response.candidates?.[0];
    const imagePart = candidate?.content?.parts?.find((p) => p.inlineData);

    if (!imagePart?.inlineData) {
      return NextResponse.json({ error: 'El modelo no devolvió ninguna imagen' }, { status: 500 });
    }

    const generatedDataUrl = `data:${imagePart.inlineData.mimeType};base64,${imagePart.inlineData.data}`;
    return NextResponse.json({ image: generatedDataUrl });
  } catch (error: any) {
    console.error('Error en Try-On:', error);
    if (error?.status === 429) {
      return NextResponse.json(
        { error: 'Límite gratuito de generación alcanzado por ahora. Espera 1 minuto e intenta de nuevo.' },
        { status: 429 }
      );
    }
    return NextResponse.json({ error: error.message || 'Error generando probador virtual' }, { status: 500 });
  }
}
