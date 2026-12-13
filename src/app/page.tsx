'use client';

import React, { useState, useEffect } from 'react';
import { Shirt, Sparkles, User, Upload, Trash2, Calendar, Sun, Loader2, CheckCircle2 } from 'lucide-react';
import { compressImageToBase64, extractBase64Parts } from '@/lib/imageUtils';

interface Garment {
  id: string;
  imageUrl: string;
  nombre: string;
  categoria: 'Superior' | 'Inferior' | 'Calzado' | 'Abrigo' | 'Accesorio';
  color: string;
  climas: string[];
  estaciones: string[];
  eventos: string[];
  horarios: string[];
}

interface Outfit {
  titulo: string;
  prendaIds: string[];
  explicacion: string;
  tryOnImage?: string;
}

const CATEGORIES = ['Todas', 'Superior', 'Inferior', 'Calzado', 'Abrigo', 'Accesorio'];

export default function ClosetApp() {
  const [activeTab, setActiveTab] = useState<'wardrobe' | 'generator' | 'profile'>('wardrobe');
  const [wardrobe, setWardrobe] = useState<Garment[]>([]);
  const [userPhoto, setUserPhoto] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<string>('Todas');

  const [isUploading, setIsUploading] = useState(false);
  const [isGeneratingOutfits, setIsGeneratingOutfits] = useState(false);
  const [tryOnLoadingIndex, setTryOnLoadingIndex] = useState<number | null>(null);

  const [clima, setClima] = useState('Templado');
  const [estacion, setEstacion] = useState('Primavera');
  const [evento, setEvento] = useState('Casual');
  const [horario, setHorario] = useState('Tarde');
  const [outfits, setOutfits] = useState<Outfit[]>([]);

  useEffect(() => {
    const savedWardrobe = localStorage.getItem('closet_wardrobe');
    const savedUserPhoto = localStorage.getItem('closet_user_photo');
    if (savedWardrobe) setWardrobe(JSON.parse(savedWardrobe));
    if (savedUserPhoto) setUserPhoto(savedUserPhoto);
  }, []);

  const saveWardrobe = (items: Garment[]) => {
    setWardrobe(items);
    localStorage.setItem('closet_wardrobe', JSON.stringify(items));
  };

  const handleGarmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    try {
      const compressedDataUrl = await compressImageToBase64(file, 600);
      const { mimeType, data } = extractBase64Parts(compressedDataUrl);

      const res = await fetch('/api/analyze-garment', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ imageBase64: data, mimeType }),
      });

      const metadata = await res.json();
      if (!res.ok) throw new Error(metadata.error);

      const newGarment: Garment = {
        id: Date.now().toString(),
        imageUrl: compressedDataUrl,
        nombre: metadata.nombre || 'Prenda',
        categoria: metadata.categoria || 'Superior',
        color: metadata.color || 'Neutro',
        climas: metadata.climas || ['Templado'],
        estaciones: metadata.estaciones || ['Primavera'],
        eventos: metadata.eventos || ['Casual'],
        horarios: metadata.horarios || ['Tarde'],
      };

      saveWardrobe([newGarment, ...wardrobe]);
    } catch (err: any) {
      alert('Error al analizar la prenda: ' + err.message);
    } finally {
      setIsUploading(false);
    }
  };

  const handleUserPhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const compressed = await compressImageToBase64(file, 800);
    setUserPhoto(compressed);
    localStorage.setItem('closet_user_photo', compressed);
  };

  const handleRemoveUserPhoto = () => {
    setUserPhoto(null);
    localStorage.removeItem('closet_user_photo');
  };

  const handleGenerateOutfits = async (mode: 'occasion' | 'weekly') => {
    if (wardrobe.length < 2) {
      alert('Sube al menos 2 prendas a tu guardarropa primero.');
      return;
    }

    setIsGeneratingOutfits(true);
    try {
      const res = await fetch('/api/generate-outfits', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          wardrobe,
          filters: { clima, estacion, evento, horario },
          mode,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setOutfits(data.outfits || []);
    } catch (err: any) {
      alert('Error generando atuendos: ' + err.message);
    } finally {
      setIsGeneratingOutfits(false);
    }
  };

  const handleTryOn = async (outfitIndex: number) => {
    if (!userPhoto) {
      alert('Primero sube una foto tuya de cuerpo completo en la pestaña "Mi Perfil / Foto".');
      setActiveTab('profile');
      return;
    }

    const outfit = outfits[outfitIndex];
    const matchedGarments = outfit.prendaIds
      .map((id) => wardrobe.find((g) => g.id === id))
      .filter(Boolean) as Garment[];

    if (matchedGarments.length === 0) return;

    setTryOnLoadingIndex(outfitIndex);
    try {
      const userParts = extractBase64Parts(userPhoto);
      const garmentParts = matchedGarments.map((g) => extractBase64Parts(g.imageUrl));

      const res = await fetch('/api/try-on', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userPhoto: userParts,
          garmentPhotos: garmentParts,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error);

      const updated = [...outfits];
      updated[outfitIndex].tryOnImage = data.image;
      setOutfits(updated);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setTryOnLoadingIndex(null);
    }
  };

  const filteredWardrobe =
    selectedCategory === 'Todas'
      ? wardrobe
      : wardrobe.filter((g) => g.categoria === selectedCategory);

  return (
    <div className="max-w-6xl mx-auto p-4 md:p-8">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <h1 className="text-2xl font-bold tracking-tight flex items-center gap-2 text-indigo-600">
            <Sparkles className="w-6 h-6" /> ClosetAI
          </h1>
          <p className="text-sm text-slate-500">Tu guardarropa inteligente y probador virtual con Google Gemini</p>
        </div>

        <nav className="flex bg-white p-1 rounded-xl shadow-sm border border-slate-200">
          <button
            onClick={() => setActiveTab('wardrobe')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === 'wardrobe' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Shirt className="w-4 h-4" /> Guardarropa ({wardrobe.length})
          </button>
          <button
            onClick={() => setActiveTab('generator')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === 'generator' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <Sparkles className="w-4 h-4" /> Crear Atuendos
          </button>
          <button
            onClick={() => setActiveTab('profile')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === 'profile' ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            <User className="w-4 h-4" /> Mi Foto {userPhoto && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />}
          </button>
        </nav>
      </header>

      {activeTab === 'wardrobe' && (
        <main className="mt-6 space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
            <div>
              <h2 className="font-semibold text-lg">Sube una prenda</h2>
              <p className="text-sm text-slate-500">
                La IA detectará automáticamente categoría, clima, estación, evento y horario.
              </p>
            </div>
            <label className="cursor-pointer bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl font-medium text-sm flex items-center gap-2 transition">
              {isUploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
              {isUploading ? 'Analizando con IA...' : 'Subir foto de prenda'}
              <input type="file" accept="image/*" onChange={handleGarmentUpload} disabled={isUploading} className="hidden" />
            </label>
          </div>

          <div className="flex gap-2 overflow-x-auto pb-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition ${
                  selectedCategory === cat
                    ? 'bg-slate-900 text-white'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-100'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {filteredWardrobe.length === 0 ? (
            <div className="text-center py-16 bg-white rounded-2xl border border-dashed border-slate-300">
              <Shirt className="w-12 h-12 text-slate-300 mx-auto mb-3" />
              <p className="text-slate-500 font-medium">Aún no hay prendas en esta categoría</p>
              <p className="text-xs text-slate-400 mt-1">Sube fotos de tus camisas, pantalones, zapatos o abrigos.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
              {filteredWardrobe.map((item) => (
                <div key={item.id} className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-sm flex flex-col">
                  <div className="relative h-52 bg-slate-100">
                    <img src={item.imageUrl} alt={item.nombre} className="w-full h-full object-cover" />
                    <span className="absolute top-2 left-2 bg-slate-900/80 text-white text-xs px-2.5 py-1 rounded-full">
                      {item.categoria}
                    </span>
                    <button
                      onClick={() => saveWardrobe(wardrobe.filter((g) => g.id !== item.id))}
                      className="absolute top-2 right-2 bg-white/90 hover:bg-red-50 text-red-600 p-1.5 rounded-full shadow"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      <h3 className="font-semibold text-sm">{item.nombre}</h3>
                      <p className="text-xs text-slate-500">Color: {item.color}</p>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {[...item.climas, ...item.eventos, ...item.horarios].slice(0, 5).map((tag, i) => (
                        <span key={i} className="text-[11px] bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md">
                          {tag}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </main>
      )}

      {activeTab === 'generator' && (
        <main className="mt-6 space-y-6">
          <div className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm space-y-5">
            <h2 className="font-semibold text-lg">Configura el contexto de tus atuendos</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Clima</label>
                <select value={clima} onChange={(e) => setClima(e.target.value)} className="w-full border border-slate-200 rounded-xl p-2.5 text-sm">
                  <option>Caluroso</option>
                  <option>Templado</option>
                  <option>Frío</option>
                  <option>Lluvioso</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Estación</label>
                <select value={estacion} onChange={(e) => setEstacion(e.target.value)} className="w-full border border-slate-200 rounded-xl p-2.5 text-sm">
                  <option>Primavera</option>
                  <option>Verano</option>
                  <option>Otoño</option>
                  <option>Invierno</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Tipo de Evento</label>
                <select value={evento} onChange={(e) => setEvento(e.target.value)} className="w-full border border-slate-200 rounded-xl p-2.5 text-sm">
                  <option>Casual</option>
                  <option>Trabajo / Oficina</option>
                  <option>Formal / Fiesta</option>
                  <option>Deportivo</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Horario del Día</label>
                <select value={horario} onChange={(e) => setHorario(e.target.value)} className="w-full border border-slate-200 rounded-xl p-2.5 text-sm">
                  <option>Mañana</option>
                  <option>Tarde</option>
                  <option>Noche</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <button
                onClick={() => handleGenerateOutfits('occasion')}
                disabled={isGeneratingOutfits}
                className="bg-indigo-600 hover:bg-indigo-700 text-white px-5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition disabled:opacity-50"
              >
                {isGeneratingOutfits ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sun className="w-4 h-4" />}
                Generar 3 opciones para esta ocasión
              </button>

              <button
                onClick={() => handleGenerateOutfits('weekly')}
                disabled={isGeneratingOutfits}
                className="bg-slate-900 hover:bg-slate-800 text-white px-5 py-2.5 rounded-xl text-sm font-medium flex items-center gap-2 transition disabled:opacity-50"
              >
                {isGeneratingOutfits ? <Loader2 className="w-4 h-4 animate-spin" /> : <Calendar className="w-4 h-4" />}
                Generar atuendos para toda la semana (7 días)
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {outfits.map((outfit, idx) => {
              const items = outfit.prendaIds
                .map((id) => wardrobe.find((g) => g.id === id))
                .filter(Boolean) as Garment[];

              return (
                <div key={idx} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm flex flex-col justify-between space-y-4">
                  <div className="space-y-3">
                    <h3 className="font-bold text-lg text-slate-800">{outfit.titulo}</h3>
                    <p className="text-sm text-slate-600">{outfit.explicacion}</p>

                    <div className="grid grid-cols-3 gap-2 pt-2">
                      {items.map((g) => (
                        <div key={g.id} className="border border-slate-100 rounded-xl p-1.5 bg-slate-50 text-center">
                          <img src={g.imageUrl} alt={g.nombre} className="w-full h-24 object-cover rounded-lg mb-1" />
                          <p className="text-[11px] font-medium truncate">{g.nombre}</p>
                        </div>
                      ))}
                    </div>

                    {outfit.tryOnImage && (
                      <div className="pt-3 border-t border-slate-100">
                        <p className="text-xs font-semibold text-indigo-600 mb-2">Así se te vería puesto:</p>
                        <img src={outfit.tryOnImage} alt="Probador virtual" className="w-full max-h-96 object-contain rounded-xl bg-slate-100" />
                      </div>
                    )}
                  </div>

                  <button
                    onClick={() => handleTryOn(idx)}
                    disabled={tryOnLoadingIndex === idx}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2.5 rounded-xl text-sm font-medium flex items-center justify-center gap-2 transition disabled:opacity-50"
                  >
                    {tryOnLoadingIndex === idx ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Generando imagen con IA...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" /> Probarme este atuendo en mi foto
                      </>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
        </main>
      )}

      {activeTab === 'profile' && (
        <main className="mt-6 max-w-xl mx-auto bg-white p-6 rounded-2xl border border-slate-200 shadow-sm text-center space-y-5">
          <h2 className="font-bold text-xl">Tu Foto Base para el Probador Virtual</h2>
          <p className="text-sm text-slate-500">
            Sube una foto tuya de cuerpo completo, con buena iluminación y de frente. La IA usará esta foto para vestirte con las combinaciones de tu guardarropa.
          </p>

          {userPhoto ? (
            <div className="space-y-4">
              <img src={userPhoto} alt="Usuario" className="max-h-96 mx-auto rounded-2xl border border-slate-200 object-contain" />
              <div className="flex justify-center gap-3">
                <label className="inline-flex cursor-pointer bg-slate-900 hover:bg-slate-800 text-white px-4 py-2 rounded-xl text-sm font-medium items-center gap-2 transition">
                  <Upload className="w-4 h-4" /> Cambiar foto
                  <input type="file" accept="image/*" onChange={handleUserPhotoUpload} className="hidden" />
                </label>

                <button
                  onClick={handleRemoveUserPhoto}
                  className="inline-flex bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 px-4 py-2 rounded-xl text-sm font-medium items-center gap-2 transition"
                >
                  <Trash2 className="w-4 h-4" /> Eliminar foto
                </button>
              </div>
            </div>
          ) : (
            <label className="block cursor-pointer border-2 border-dashed border-slate-300 hover:border-indigo-500 rounded-2xl p-12 transition">
              <User className="w-12 h-12 text-slate-400 mx-auto mb-2" />
              <span className="text-sm font-medium text-indigo-600">Haz clic para subir tu foto de cuerpo completo</span>
              <input type="file" accept="image/*" onChange={handleUserPhotoUpload} className="hidden" />
            </label>
          )}
        </main>
      )}
    </div>
  );
}
