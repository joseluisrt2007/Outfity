import { GoogleGenAI, Type } from '@google/genai';
import { NextResponse } from 'next/server';

export const maxDuration = 60;

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(req: Request) {
  try {
    const { imageBase64, mimeType } = await req.json();

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: [
        {
          inlineData: {
            data: imageBase64,
            mimeType: mimeType || 'image/jpeg',
          },
        },
        'Analiza esta prenda de vestir femenina y clasifícala en español para un guardarropa virtual. Si es un vestido, mono, jumper o enterizo, usa la categoría "Cuerpo completo".',
      ],
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            nombre: { type: Type.STRING, description: 'Nombre corto y descriptivo (ej. Blusa de Seda Blanca o Vestido Midi Negro)' },
            categoria: {
              type: Type.STRING,
              enum: ['Superior', 'Inferior', 'Cuerpo completo', 'Calzado', 'Abrigo', 'Accesorio'],
            },
            color: { type: Type.STRING },
            climas: {
              type: Type.ARRAY,
              items: { type: Type.STRING, enum: ['Caluroso', 'Templado', 'Frío', 'Lluvioso'] },
            },
            estaciones: {
              type: Type.ARRAY,
              items: { type: Type.STRING, enum: ['Primavera', 'Verano', 'Otoño', 'Invierno'] },
            },
            eventos: {
              type: Type.ARRAY,
              items: { type: Type.STRING, enum: ['Casual', 'Trabajo / Oficina', 'Formal / Fiesta', 'Deportivo'] },
            },
            horarios: {
              type: Type.ARRAY,
              items: { type: Type.STRING, enum: ['Mañana', 'Tarde', 'Noche'] },
            },
          },
          required: ['nombre', 'categoria', 'color', 'climas', 'estaciones', 'eventos', 'horarios'],
        },
      },
    });

    const data = JSON.parse(response.text || '{}');
    return NextResponse.json(data);
  } catch (error: any) {
    console.error('Error analizando prenda:', error);
    return NextResponse.json({ error: error.message || 'Error al analizar prenda' }, { status: 500 });
  }
}
