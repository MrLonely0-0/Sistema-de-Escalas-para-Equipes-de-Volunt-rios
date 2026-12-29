import React, { useRef, useState } from 'react';
import { Camera, Loader2, Trash2 } from 'lucide-react';
import { Avatar } from './ui';
import { useApp } from '../lib/store';
import { fileToDataUrl, isCloud, shrinkImage, uploadAvatar } from '../lib/supabase';
import type { Volunteer } from '../lib/types';

/**
 * Foto de perfil: sobe para o Supabase Storage em produção e usa data URL
 * no modo demonstração. Qualquer pessoa pode trocar a própria; líder+ também
 * troca a de quem lidera.
 */
export const PhotoPicker: React.FC<{
  volunteer: Volunteer;
  size?: number;
  canEdit?: boolean;
  label?: string;
}> = ({ volunteer, size = 96, canEdit = true, label = 'Trocar foto' }) => {
  const { updateVolunteer, notify, churchId } = useApp();
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      notify('Escolha um arquivo de imagem (JPG, PNG ou WebP).', 'danger');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      notify('A imagem precisa ter menos de 8 MB.', 'danger');
      return;
    }
    setBusy(true);
    try {
      const shrunk = await shrinkImage(file, 512);
      const url =
        isCloud && churchId ? await uploadAvatar(churchId, volunteer.id, shrunk) : await fileToDataUrl(shrunk);
      updateVolunteer(volunteer.id, { photo: url });
      notify('Foto atualizada', 'success');
    } catch (err) {
      notify(err instanceof Error ? err.message : 'Não foi possível enviar a foto', 'danger');
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="photo-picker" style={{ width: size }}>
      <Avatar name={volunteer.name} color={volunteer.avatarColor} photo={volunteer.photo} size={size} />
      {canEdit && (
        <>
          <button
            type="button"
            className="photo-picker-btn"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            title={volunteer.photo ? 'Trocar foto' : 'Adicionar foto'}
            aria-label={label}
          >
            {busy ? <Loader2 size={14} className="spin" /> : <Camera size={14} />}
          </button>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            hidden
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
          {volunteer.photo && !busy && (
            <button
              type="button"
              className="photo-picker-remove"
              onClick={() => {
                updateVolunteer(volunteer.id, { photo: undefined });
                notify('Foto removida');
              }}
              title="Remover foto"
              aria-label="Remover foto"
            >
              <Trash2 size={12} />
            </button>
          )}
        </>
      )}
    </div>
  );
};
