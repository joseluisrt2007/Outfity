import { GoogleGenAI, Type } from '@google/genai';
import { NextResponse } from 'next/server';

export const maxDuration = 60;

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export async function POST(req: Request) {
  try {
    const { wardrobe, filters, mode } = await req.json();

    const cleanWardrobe = wardrobe.map((item: any) => ({
      id: item.id,
      nombre: item.nombre,
      categoria: item.categoria,
      color: item.color,
      climas: item.climas,
      estaciones: item.estaciones,
      eventos: item.eventos,
      horarios: item.horarios,
    }));

    const prompt =
      mode === 'weekly'
        ? `Eres una estilista experta en moda femenina. Con base en este guardarropa de mujer: ${JSON.stringify(cleanWardrobe)}, arma 7 atuendos completos (uno para cada día de la semana: Lunes a Domingo) considerando estos filtros preferidos: ${JSON.stringify(filters)}. Si usas una prenda de categoría "Cuerpo completo" (vestido/enterizo), NO agregues prendas de "Superior" ni "Inferior" (solo calzado, abrigo o accesorios). Usa únicamente los IDs existentes en el guardarropa.`
        : `Eres una estilista experta en moda femenina. Con base en este guardarropa de mujer: ${JSON.stringify(cleanWardrobe)}, arma 3 opciones distintas de atuendos completos para estas condiciones: ${JSON.stringify(filters)}. Si usas una prenda de categoría "Cuerpo completo" (vestido/enterizo), NO agregues prendas de "Superior" ni "Inferior" (solo calzado, abrigo o accesorios). Usa únicamente los IDs existentes en el guardarropa.`;

    const response = await ai.models.generateContent({
      model: 'gemini-3.5-flash-lite',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              titulo: { type: Type.STRING, description: 'Ej. Lunes - Oficina Casual o Opción 1' },
              prendaIds: {
                type: Type.ARRAY,
                items: { type: Type.STRING },
                description: 'Lista de IDs de prendas del guardarropa que conforman el atuendo',
              },
              explicacion: {
                type: Type.STRING,
                description: 'Por qué combinan bien los colores, texturas y estilo para la ocasión',
              },
            },
            required: ['titulo', 'prendaIds', 'explicacion'],
          },
        },
      },
    });

    const outfits = JSON.parse(response.text || '[]');
    return NextResponse.json({ outfits });
  } catch (error: any) {
    console.error('Error generando atuendos:', error);
    return NextResponse.json({ error: error.message || 'Error generando atuendos' }, { status: 500 });
  }
}
