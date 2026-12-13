'use client';

import React, { useState } from 'react';
import {
  X,
  FolderOpen,
  Upload,
  Plus,
  Trash2,
  Edit3,
  Check,
  MapPin,
  Eye,
  MessageSquare,
  Box,
  Compass,
} from 'lucide-react';
import { validateGltfBinary } from '@/lib/models/gltfValidation';
import {
  LibraryModelMeta,
  PlacedModelInstance,
  WORLD_LOCATION_PRESETS,
  WorldLocationId,
} from '@/lib/models/placement';

interface ModelLibraryDrawerProps {
  open: boolean;
  onClose: () => void;
  models: LibraryModelMeta[];
  placedModels: PlacedModelInstance[];
  onUploadModel: (file: File, customName: string) => Promise<void>;
  onRenameModel: (id: string, newName: string) => Promise<void>;
  onDeleteModel: (id: string) => Promise<void>;
  onPlaceModel: (
    model: LibraryModelMeta,
    locationId: Exclude<WorldLocationId, 'custom'>,
    scaleMultiplier: number,
    rotationDeg?: number
  ) => void;
  onRemovePlacedModel: (instanceId: string) => void;
  onFocusPlacedModel: (item: PlacedModelInstance) => void;
  onOpenAiChat: () => void;
}

export default function ModelLibraryDrawer({
  open,
  onClose,
  models,
  placedModels,
  onUploadModel,
  onRenameModel,
  onDeleteModel,
  onPlaceModel,
  onRemovePlacedModel,
  onFocusPlacedModel,
  onOpenAiChat,
}: ModelLibraryDrawerProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [customName, setCustomName] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState('');

  const [placeLocationById, setPlaceLocationById] = useState<
    Record<string, Exclude<WorldLocationId, 'custom'>>
  >({});
  const [placeScaleById, setPlaceScaleById] = useState<Record<string, number>>({});
  const [placeRotationById, setPlaceRotationById] = useState<Record<string, number>>({});

  if (!open) return null;

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buf = await file.arrayBuffer();
      const check = validateGltfBinary(buf, file.name);
      if (!check.valid) {
        setSelectedFile(null);
        setUploadError(check.reason);
        e.target.value = '';
        return;
      }
      setSelectedFile(file);
      setUploadError('');
      if (!customName.trim()) {
        setCustomName(file.name.replace(/\.(glb|gltf)$/i, ''));
      }
    } catch {
      setSelectedFile(null);
      setUploadError("Faylni o'qishda xatolik yuz berdi.");
    }
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setUploadError('Avval .glb yoki .gltf fayl tanlang.');
      return;
    }
    const finalName =
      customName.trim() || selectedFile.name.replace(/\.(glb|gltf)$/i, '');
    setUploading(true);
    setUploadError('');
    try {
      await onUploadModel(selectedFile, finalName);
      setSelectedFile(null);
      setCustomName('');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : String(err));
    } finally {
      setUploading(false);
    }
  };

  const handleSaveRename = async (id: string) => {
    if (!editingName.trim()) return;
    await onRenameModel(id, editingName.trim());
    setEditingId(null);
    setEditingName('');
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  };

  return (
    <aside
      aria-label="3D Modellar Kutubxonasi"
      className="fixed top-14 right-0 bottom-0 z-30 w-full max-w-[480px] bg-[#0B0E17] border-l border-slate-800 flex flex-col overflow-hidden"
    >
      <div className="flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-[#07090E] shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/40 flex items-center justify-center text-cyan-400">
            <FolderOpen className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-semibold text-slate-100">
              3D Modellar Kutubxonasi
            </h2>
            <p className="text-[11px] text-slate-400">
              .GLB / .GLTF yuklang, nom bering va AI Chat orqali joylashtiring
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Kutubxonani yopish"
          className="p-2 rounded-lg text-slate-400 hover:text-slate-100 hover:bg-slate-800 transition-colors"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 space-y-4 text-xs text-slate-200">
        <form
          onSubmit={handleUploadSubmit}
          className="p-3.5 rounded-xl bg-slate-900/75 border border-slate-800 space-y-3"
        >
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-100 flex items-center gap-1.5">
              <Upload className="w-3.5 h-3.5 text-cyan-400" />
              Yangi 3D Model Yuklash
            </span>
            <span className="text-[10px] font-mono text-slate-400">.GLB / .GLTF</span>
          </div>

          <label className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-lg border border-dashed border-slate-700 bg-[#07090E] hover:border-cyan-500 cursor-pointer transition-colors">
            <span className="truncate text-slate-300">
              {selectedFile
                ? `${selectedFile.name} (${formatBytes(selectedFile.size)})`
                : 'Kompyuterdan .glb yoki .gltf fayl tanlang'}
            </span>
            <span className="px-2 py-1 rounded bg-slate-800 text-cyan-300 text-[11px] font-medium shrink-0">
              Tanlash
            </span>
            <input
              data-testid="library-file-input"
              type="file"
              accept=".glb,.gltf"
              onChange={handleFilePick}
              className="sr-only"
            />
          </label>

          <div className="space-y-1">
            <label
              htmlFor="library-model-name"
              className="block text-[11px] font-medium text-slate-300"
            >
              Model nomi (AI chatga shu nom bilan buyruq berasiz)
            </label>
            <input
              id="library-model-name"
              data-testid="library-model-name-input"
              type="text"
              placeholder="Masalan: Yangi To'g'on, GES Binosi, Qutqaruv Minora"
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg bg-[#07090E] border border-slate-700 text-slate-100 focus:outline-none focus:border-cyan-500"
            />
          </div>

          {uploadError && (
            <div className="p-2 rounded-lg border border-rose-500/40 bg-rose-950/30 text-[11px] text-rose-200">
              {uploadError}
            </div>
          )}

          <button
            type="submit"
            data-testid="library-save-btn"
            disabled={uploading || !selectedFile}
            className="w-full inline-flex items-center justify-center gap-1.5 py-2 px-4 rounded-lg bg-cyan-500 text-slate-950 font-semibold hover:bg-cyan-400 disabled:opacity-50 transition-colors"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{uploading ? 'Saqlanmoqda...' : 'Kutubxonaga Saqlash'}</span>
          </button>
        </form>

        <button
          type="button"
          onClick={onOpenAiChat}
          className="w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-cyan-950/35 border border-cyan-500/40 hover:border-cyan-400 text-left transition-colors"
        >
          <div className="flex items-center gap-2.5">
            <MessageSquare className="w-4 h-4 text-cyan-400 shrink-0" />
            <div>
              <div className="font-semibold text-cyan-200">
                AI Chat orqali joylashtirish
              </div>
              <div className="text-[11px] text-slate-400">
                Masalan: &quot;Yangi To&apos;g&apos;on ni to&apos;g&apos;on o&apos;rniga o&apos;rnat&quot;
              </div>
            </div>
          </div>
          <span className="text-[11px] font-medium text-cyan-300 shrink-0">Ochish →</span>
        </button>

        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-semibold text-slate-200">
              Saqlangan Modellar ({models.length})
            </h3>
            <span className="text-[10px] font-mono text-slate-500">
              Brauzerda doimiy saqlanadi
            </span>
          </div>

          {models.length === 0 ? (
            <div className="p-4 rounded-xl border border-slate-800 bg-[#07090E] text-center text-slate-400 space-y-1">
              <Box className="w-6 h-6 text-slate-600 mx-auto" />
              <div className="font-medium text-slate-300">Kutubxona hozircha bo&apos;sh</div>
              <div className="text-[11px]">
                Yuqoridan .glb yoki .gltf model yuklab, unga nom bering.
              </div>
            </div>
          ) : (
            <div className="space-y-2.5" data-testid="library-models-list">
              {models.map((m) => {
                const looksLikeVessel = /hitem3d|usv|ship|boat|kema|qayiq/i.test(
                  `${m.name} ${m.fileName}`
                );
                const selectedLoc =
                  placeLocationById[m.id] ?? (looksLikeVessel ? 'usv' : 'dam');
                const selectedScale = placeScaleById[m.id] ?? 1;
                const selectedRot = placeRotationById[m.id] ?? 0;
                const isActiveAsUsv = placedModels.some(
                  (p) => p.replaceUsv && p.modelId === m.id
                );
                const isEditing = editingId === m.id;

                return (
                  <div
                    key={m.id}
                    data-testid={`library-model-card-${m.id}`}
                    className="p-3 rounded-xl border border-slate-800 bg-[#07090E] space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      {isEditing ? (
                        <div className="flex-1 flex items-center gap-1.5">
                          <input
                            type="text"
                            value={editingName}
                            onChange={(e) => setEditingName(e.target.value)}
                            className="flex-1 px-2 py-1 text-xs rounded bg-slate-900 border border-cyan-500 text-slate-100 focus:outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => handleSaveRename(m.id)}
                            aria-label="Nomni saqlash"
                            className="p-1.5 rounded bg-cyan-500 text-slate-950 hover:bg-cyan-400"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-100 truncate">
                            {m.name}
                          </div>
                          <div className="text-[10px] font-mono text-slate-400 truncate">
                            {m.fileName} · {formatBytes(m.sizeBytes)}
                          </div>
                        </div>
                      )}

                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingId(m.id);
                            setEditingName(m.name);
                          }}
                          aria-label={`${m.name} nomini o'zgartirish`}
                          className="p-1.5 rounded text-slate-400 hover:text-cyan-300 hover:bg-slate-800"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteModel(m.id)}
                          aria-label={`${m.name} ni o'chirish`}
                          className="p-1.5 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-2 pt-2 border-t border-slate-800/80">
                      <div className="flex items-center gap-2">
                        <select
                          aria-label={`${m.name} joylashuvi`}
                          value={selectedLoc}
                          onChange={(e) =>
                            setPlaceLocationById((prev) => ({
                              ...prev,
                              [m.id]: e.target.value as Exclude<WorldLocationId, 'custom'>,
                            }))
                          }
                          className="flex-1 px-2.5 py-1.5 text-[11px] rounded-lg bg-slate-900 border border-slate-700 text-slate-200 focus:outline-none focus:border-cyan-500"
                        >
                          {WORLD_LOCATION_PRESETS.map((loc) => (
                            <option key={loc.id} value={loc.id}>
                              {loc.labelUz}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          data-testid={`place-model-btn-${m.id}`}
                          onClick={() =>
                            onPlaceModel(m, selectedLoc, selectedScale, selectedRot)
                          }
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-cyan-500 hover:text-slate-950 text-cyan-300 border border-slate-700 font-medium text-[11px] transition-colors shrink-0"
                        >
                          <MapPin className="w-3 h-3" />
                          <span>O&apos;rnatish</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2 text-[10px] font-mono text-slate-400">
                        <span>Masshtab:</span>
                        <input
                          type="range"
                          min="0.3"
                          max="3.0"
                          step="0.1"
                          value={selectedScale}
                          onChange={(e) =>
                            setPlaceScaleById((prev) => ({
                              ...prev,
                              [m.id]: parseFloat(e.target.value),
                            }))
                          }
                          className="flex-1 accent-cyan-400 h-1 bg-slate-800 rounded cursor-pointer"
                        />
                        <span className="text-cyan-300 w-8 text-right">
                          {selectedScale.toFixed(1)}x
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-0.5">
                        <div className="flex items-center gap-1 text-[10px] font-mono text-slate-400">
                          <span>Burilish:</span>
                          {[0, 90, 180, 270].map((deg) => (
                            <button
                              key={deg}
                              type="button"
                              onClick={() =>
                                setPlaceRotationById((prev) => ({ ...prev, [m.id]: deg }))
                              }
                              className={`px-1.5 py-0.5 rounded border transition-colors ${
                                selectedRot === deg
                                  ? 'border-cyan-500 bg-cyan-950/50 text-cyan-200'
                                  : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                              }`}
                            >
                              {deg}°
                            </button>
                          ))}
                        </div>

                        <button
                          type="button"
                          data-testid={`use-as-usv-btn-${m.id}`}
                          onClick={() => onPlaceModel(m, 'usv', selectedScale, selectedRot)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-[10px] font-semibold border transition-colors shrink-0 ${
                            isActiveAsUsv
                              ? 'border-orange-400 bg-orange-950/50 text-orange-200'
                              : 'border-orange-500/40 bg-orange-950/20 text-orange-300 hover:bg-orange-500 hover:text-slate-950'
                          }`}
                        >
                          <Compass className="w-3 h-3" />
                          <span>{isActiveAsUsv ? 'Faol USV' : 'USV sifatida'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {placedModels.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <h3 className="text-xs font-semibold text-slate-200">
              Sahnaga O&apos;rnatilgan Modellar ({placedModels.length})
            </h3>
            <div className="space-y-2" data-testid="placed-models-list">
              {placedModels.map((item) => (
                <div
                  key={item.instanceId}
                  className="p-2.5 rounded-lg border border-cyan-500/30 bg-cyan-950/15 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-semibold text-cyan-200 truncate">
                      {item.modelName}
                    </div>
                    <div className="text-[10px] font-mono text-slate-400 truncate">
                      {item.locationLabel}
                      {!item.replaceUsv ? ` · (${Math.round(item.x)}m, ${Math.round(item.z)}m)` : ''}
                      {item.replaceDam ? " · To'g'on o'rnida" : ''}
                      {item.replaceUsv ? " · Avtonom USV o'rnida" : ''}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => onFocusPlacedModel(item)}
                      aria-label={`${item.modelName} ga kamerani yo'naltirish`}
                      className="p-1.5 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemovePlacedModel(item.instanceId)}
                      aria-label={`${item.modelName} ni sahnadan olib tashlash`}
                      className="p-1.5 rounded bg-slate-800 hover:bg-rose-900/60 text-rose-300"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </aside>
  );
}
