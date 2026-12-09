import React from 'react';
import { StickerKind, StickerPositionId, StickerSizeId } from '../types/letter';

export const STICKER_CATALOG: {
  kind: StickerKind;
  name: string;
  category: 'Romántico' | 'Botánico' | 'Celeste' | 'Postal';
  defaultNote: string;
}[] = [
  { kind: 'sakura', name: 'Flor de Sakura', category: 'Botánico', defaultNote: 'Primavera en papel' },
  { kind: 'corazon_lacre', name: 'Corazón Lacre', category: 'Romántico', defaultNote: 'Con todo mi cariño' },
  { kind: 'carta_voladora', name: 'Sobre Alado', category: 'Postal', defaultNote: 'Enviado pensando en ti' },
  { kind: 'rosa_prensada', name: 'Rosa Prensada', category: 'Romántico', defaultNote: 'Recuerdo eterno' },
  { kind: 'olivo', name: 'Rama de Olivo', category: 'Botánico', defaultNote: 'Paz y calma' },
  { kind: 'mariposa', name: 'Mariposa Dorada', category: 'Botánico', defaultNote: 'Nuevos comienzos' },
  { kind: 'media_luna', name: 'Luna Menguante', category: 'Celeste', defaultNote: 'Bajo la misma luna' },
  { kind: 'estrella_polar', name: 'Estrella Polar', category: 'Celeste', defaultNote: 'Mi norte favorito' },
  { kind: 'taza_cafe', name: 'Taza de Café', category: 'Postal', defaultNote: 'Charla pendiente' },
  { kind: 'sello_postal', name: 'Correo Aéreo', category: 'Postal', defaultNote: 'Prioridad afectiva' },
  { kind: 'camara_polaroid', name: 'Instante 35mm', category: 'Postal', defaultNote: 'Foto guardada' },
  { kind: 'hoja_otono', name: 'Hoja de Otoño', category: 'Botánico', defaultNote: 'Tardes tranquilas' },
  { kind: 'nube_serena', name: 'Nube Serena', category: 'Celeste', defaultNote: 'Respiro suave' },
  { kind: 'lazo_cinta', name: 'Lazo de Seda', category: 'Romántico', defaultNote: 'Detalle especial' },
  { kind: 'destello_dorado', name: 'Destellos', category: 'Celeste', defaultNote: 'Instante brillante' },
  { kind: 'hecho_con_amor', name: 'Sello Artesanal', category: 'Romántico', defaultNote: 'Hecho con amor' },
  { kind: 'disco_vinilo', name: 'Vinilo Musical', category: 'Postal', defaultNote: 'Nuestra banda sonora' },
  { kind: 'boleto_viaje', name: 'Boleto de Viaje', category: 'Postal', defaultNote: 'Próxima escapada' },
  { kind: 'carta_botanica', name: 'Ramo Lavanda', category: 'Botánico', defaultNote: 'Aroma de calma' },
  { kind: 'copa_brindis', name: 'Brindis Dorado', category: 'Romántico', defaultNote: 'Por nosotros' },
  { kind: 'reloj_arena', name: 'Reloj de Arena', category: 'Celeste', defaultNote: 'Nuestro tiempo juntos' },
  { kind: 'llave_antigua', name: 'Llave Secreta', category: 'Romántico', defaultNote: 'Guarda este secreto' },
  { kind: 'brujula', name: 'Brújula', category: 'Postal', defaultNote: 'Siempre hacia ti' },
  { kind: 'ramo_rosas', name: 'Ramillete', category: 'Botánico', defaultNote: 'Para alegrar tu día' },
  { kind: 'girasol', name: 'Girasol Radiante', category: 'Botánico', defaultNote: 'Luz para tu día' },
  { kind: 'cereza_dulce', name: 'Cerezas Dulces', category: 'Romántico', defaultNote: 'Detalle dulce' },
  { kind: 'pergamino_real', name: 'Pergamino Real', category: 'Postal', defaultNote: 'Edición especial' },
  { kind: 'origami_grulla', name: 'Grulla Origami', category: 'Botánico', defaultNote: 'Buenos deseos' },
  { kind: 'pluma_tintero', name: 'Pluma y Tintero', category: 'Postal', defaultNote: 'Escrito a mano' },
  { kind: 'constelacion', name: 'Constelación', category: 'Celeste', defaultNote: 'Estrellas alineadas' },
  { kind: 'vela_romantica', name: 'Vela Cálida', category: 'Romántico', defaultNote: 'Luz nocturna' },
  { kind: 'te_matcha', name: 'Té Matcha', category: 'Botánico', defaultNote: 'Pausa serena' },
];

export const STICKER_POSITIONS: { id: StickerPositionId; label: string }[] = [
  { id: 'top-right', label: 'Arriba derecha' },
  { id: 'top-left', label: 'Arriba izquierda' },
  { id: 'mid-right', label: 'Centro derecha' },
  { id: 'mid-left', label: 'Centro izquierda' },
  { id: 'bottom-right', label: 'Abajo derecha' },
  { id: 'bottom-left', label: 'Abajo izquierda' },
];

export const STICKER_SIZES: { id: StickerSizeId; label: string; px: number }[] = [
  { id: 'sm', label: 'Pequeño', px: 54 },
  { id: 'md', label: 'Mediano', px: 72 },
  { id: 'lg', label: 'Grande', px: 90 },
];

interface StickerGraphicProps {
  kind: StickerKind;
  sizePx?: number;
}

export const StickerGraphic: React.FC<StickerGraphicProps> = ({ kind, sizePx = 68 }) => {
  const renderArt = () => {
    switch (kind) {
      case 'sakura':
        return (
          <g>
            {[0, 72, 144, 216, 288].map((deg) => (
              <path
                key={deg}
                d="M50 50 C41 33 42 19 50 15 C58 19 59 33 50 50 Z"
                fill="#F7C5D0"
                stroke="#D9829B"
                strokeWidth="1.8"
                transform={`rotate(${deg} 50 50)`}
              />
            ))}
            <circle cx="50" cy="50" r="7" fill="#FDE68A" stroke="#D97706" strokeWidth="1.5" />
          </g>
        );
      case 'corazon_lacre':
        return (
          <g>
            <circle cx="50" cy="50" r="34" fill="#9E1F34" stroke="#6E1222" strokeWidth="2" />
            <circle cx="50" cy="50" r="27" fill="none" stroke="#F8D2D8" strokeOpacity="0.35" strokeWidth="1.5" />
            <path
              d="M50 64 C50 64 34 52 34 42 C34 36.5 38.2 33 42.8 33 C45.8 33 48.5 34.7 50 37 C51.5 34.7 54.2 33 57.2 33 C61.8 33 66 36.5 66 42 C66 52 50 64 50 64 Z"
              fill="#FBE4E7"
            />
          </g>
        );
      case 'carta_voladora':
        return (
          <g>
            <path d="M16 44 C26 30 35 34 39 45" fill="#F5F0E6" stroke="#8A7E6E" strokeWidth="1.8" />
            <path d="M84 44 C74 30 65 34 61 45" fill="#F5F0E6" stroke="#8A7E6E" strokeWidth="1.8" />
            <rect x="27" y="36" width="46" height="32" rx="4" fill="#FFFDF8" stroke="#5A5247" strokeWidth="2" />
            <polyline points="27,36 50,55 73,36" fill="none" stroke="#5A5247" strokeWidth="2" />
            <circle cx="50" cy="54" r="5" fill="#9E1F34" />
          </g>
        );
      case 'rosa_prensada':
        return (
          <g>
            <path d="M50 48 L50 84" stroke="#3F6E4A" strokeWidth="2.8" strokeLinecap="round" />
            <path d="M50 66 C40 60 34 62 34 69 C40 72 46 70 50 66 Z" fill="#6AA075" stroke="#3F6E4A" strokeWidth="1.6" />
            <path d="M50 58 C60 52 66 54 66 61 C60 64 54 62 50 58 Z" fill="#6AA075" stroke="#3F6E4A" strokeWidth="1.6" />
            <circle cx="50" cy="36" r="16" fill="#D9536F" stroke="#9E2740" strokeWidth="2" />
            <path d="M41 34 C44 26 56 26 59 35 C55 43 44 42 43 34" fill="none" stroke="#FCE7EB" strokeWidth="2" strokeLinecap="round" />
          </g>
        );
      case 'olivo':
        return (
          <g>
            <path d="M26 74 C40 56 54 38 74 22" fill="none" stroke="#4D6644" strokeWidth="2.6" strokeLinecap="round" />
            <ellipse cx="40" cy="48" rx="9" ry="4.5" transform="rotate(-35 40 48)" fill="#89A87B" stroke="#4D6644" strokeWidth="1.5" />
            <ellipse cx="56" cy="44" rx="9" ry="4.5" transform="rotate(25 56 44)" fill="#89A87B" stroke="#4D6644" strokeWidth="1.5" />
            <ellipse cx="54" cy="30" rx="8.5" ry="4" transform="rotate(-40 54 30)" fill="#A1BE92" stroke="#4D6644" strokeWidth="1.5" />
            <ellipse cx="67" cy="33" rx="8" ry="4" transform="rotate(20 67 33)" fill="#A1BE92" stroke="#4D6644" strokeWidth="1.5" />
            <circle cx="48" cy="56" r="4" fill="#3B3A42" />
          </g>
        );
      case 'mariposa':
        return (
          <g>
            <path d="M50 50 C34 26 16 28 20 47 C22 55 36 56 50 50 Z" fill="#E8B85D" stroke="#8C6321" strokeWidth="1.8" />
            <path d="M50 50 C66 26 84 28 80 47 C78 55 64 56 50 50 Z" fill="#E8B85D" stroke="#8C6321" strokeWidth="1.8" />
            <path d="M50 52 C37 56 26 68 33 74 C41 78 48 66 50 52 Z" fill="#F4D38B" stroke="#8C6321" strokeWidth="1.8" />
            <path d="M50 52 C63 56 74 68 67 74 C59 78 52 66 50 52 Z" fill="#F4D38B" stroke="#8C6321" strokeWidth="1.8" />
            <line x1="50" y1="34" x2="50" y2="70" stroke="#4A3516" strokeWidth="3" strokeLinecap="round" />
          </g>
        );
      case 'media_luna':
        return (
          <g>
            <path
              d="M58 22 A27 27 0 1 0 74 68 A21 21 0 1 1 58 22 Z"
              fill="#F1C86A"
              stroke="#9C7521"
              strokeWidth="2"
              strokeLinejoin="round"
            />
            <circle cx="67" cy="34" r="3" fill="#F1C86A" stroke="#9C7521" strokeWidth="1.2" />
          </g>
        );
      case 'estrella_polar':
        return (
          <g>
            <path
              d="M50 14 L56 42 L84 48 L56 54 L50 82 L44 54 L16 48 L44 42 Z"
              fill="#1E3A6E"
              stroke="#D4AF6A"
              strokeWidth="2.5"
              strokeLinejoin="round"
            />
            <circle cx="50" cy="48" r="5" fill="#F6E2A8" />
          </g>
        );
      case 'taza_cafe':
        return (
          <g>
            <path d="M40 24 C37 19 43 16 41 11" fill="none" stroke="#9B8D7B" strokeWidth="2" strokeLinecap="round" />
            <path d="M53 24 C50 19 56 16 54 11" fill="none" stroke="#9B8D7B" strokeWidth="2" strokeLinecap="round" />
            <path d="M27 36 H67 V56 C67 68 58 75 47 75 C36 75 27 68 27 56 Z" fill="#F8F3EA" stroke="#4A3F35" strokeWidth="2" />
            <path d="M67 42 C76 42 76 58 67 58" fill="none" stroke="#4A3F35" strokeWidth="2.2" />
            <ellipse cx="47" cy="36" rx="20" ry="5" fill="#7A4E32" stroke="#4A3F35" strokeWidth="1.8" />
            <ellipse cx="47" cy="77" rx="26" ry="5" fill="#EAE2D3" stroke="#4A3F35" strokeWidth="1.8" />
          </g>
        );
      case 'sello_postal':
        return (
          <g>
            <rect x="18" y="24" width="64" height="52" rx="4" fill="#F5F0E6" stroke="#1E3A6E" strokeWidth="2" strokeDasharray="4 3" />
            <circle cx="50" cy="50" r="18" fill="none" stroke="#9E1F34" strokeWidth="2" />
            <text x="50" y="48" textAnchor="middle" fill="#1E3A6E" fontSize="9" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
              CORREO
            </text>
            <text x="50" y="58" textAnchor="middle" fill="#9E1F34" fontSize="8" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
              AÉREO
            </text>
          </g>
        );
      case 'camara_polaroid':
        return (
          <g transform="rotate(-6 50 50)">
            <rect x="23" y="20" width="54" height="62" rx="3" fill="#FFFFFF" stroke="#3B3834" strokeWidth="2" />
            <rect x="29" y="26" width="42" height="36" fill="#2A4A63" />
            <circle cx="50" cy="40" r="8" fill="#F3C978" />
            <path d="M29 62 L44 47 L56 57 L64 50 L71 62 Z" fill="#182C3D" />
          </g>
        );
      case 'hoja_otono':
        return (
          <g>
            <path
              d="M50 18 C66 30 74 48 64 66 C56 76 44 76 36 66 C26 48 34 30 50 18 Z"
              fill="#C9643B"
              stroke="#7A3418"
              strokeWidth="2"
            />
            <line x1="50" y1="24" x2="50" y2="82" stroke="#7A3418" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M50 42 L61 36 M50 54 L39 48 M50 62 L60 56" stroke="#7A3418" strokeWidth="1.6" strokeLinecap="round" />
          </g>
        );
      case 'nube_serena':
        return (
          <g>
            <path
              d="M32 64 H69 C76 64 81 58 81 52 C81 46 76 41 70 41 C68 31 59 25 49 27 C41 28 35 34 34 42 C26 43 21 49 21 55 C21 60 26 64 32 64 Z"
              fill="#EBF2F7"
              stroke="#5A7A96"
              strokeWidth="2"
            />
            <circle cx="43" cy="49" r="2" fill="#4A647A" />
            <circle cx="58" cy="49" r="2" fill="#4A647A" />
            <path d="M47 54 Q50.5 57 54 54" fill="none" stroke="#4A647A" strokeWidth="1.8" strokeLinecap="round" />
          </g>
        );
      case 'lazo_cinta':
        return (
          <g>
            <path d="M50 46 C36 28 20 30 24 44 C27 52 38 52 50 46 Z" fill="#D97489" stroke="#8C1D2F" strokeWidth="2" />
            <path d="M50 46 C64 28 80 30 76 44 C73 52 62 52 50 46 Z" fill="#D97489" stroke="#8C1D2F" strokeWidth="2" />
            <path d="M46 49 L34 76 L44 71 L49 52 Z" fill="#C45C72" stroke="#8C1D2F" strokeWidth="1.8" />
            <path d="M54 49 L66 76 L56 71 L51 52 Z" fill="#C45C72" stroke="#8C1D2F" strokeWidth="1.8" />
            <circle cx="50" cy="47" r="6" fill="#8C1D2F" />
          </g>
        );
      case 'destello_dorado':
        return (
          <g>
            <path d="M44 20 L48 38 L66 42 L48 46 L44 64 L40 46 L22 42 L40 38 Z" fill="#F2C864" stroke="#9C731D" strokeWidth="1.8" />
            <path d="M68 54 L70 63 L79 65 L70 67 L68 76 L66 67 L57 65 L66 63 Z" fill="#F9DF9B" stroke="#9C731D" strokeWidth="1.5" />
          </g>
        );
      case 'hecho_con_amor':
        return (
          <g>
            <rect x="18" y="28" width="64" height="44" rx="22" fill="#F9ECEF" stroke="#8C1D2F" strokeWidth="2.2" />
            <text x="50" y="47" textAnchor="middle" fill="#8C1D2F" fontSize="9.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
              HECHO
            </text>
            <text x="50" y="59" textAnchor="middle" fill="#8C1D2F" fontSize="9.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
              CON AMOR
            </text>
          </g>
        );
      case 'disco_vinilo':
        return (
          <g>
            <circle cx="50" cy="50" r="30" fill="#1F242D" stroke="#0F1115" strokeWidth="2" />
            <circle cx="50" cy="50" r="22" fill="none" stroke="#454E5E" strokeWidth="1" />
            <circle cx="50" cy="50" r="16" fill="none" stroke="#454E5E" strokeWidth="1" />
            <circle cx="50" cy="50" r="10" fill="#D47486" stroke="#8C1D2F" strokeWidth="1.5" />
            <circle cx="50" cy="50" r="2.6" fill="#FFFFFF" />
          </g>
        );
      case 'boleto_viaje':
        return (
          <g transform="rotate(-8 50 50)">
            <rect x="17" y="31" width="66" height="38" rx="4" fill="#F5E6C8" stroke="#7A5622" strokeWidth="2" />
            <line x1="63" y1="31" x2="63" y2="69" stroke="#7A5622" strokeWidth="1.6" strokeDasharray="3 2" />
            <text x="40" y="49" textAnchor="middle" fill="#7A5622" fontSize="9" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
              VIAJE
            </text>
            <text x="40" y="60" textAnchor="middle" fill="#8C1D2F" fontSize="7.5" fontWeight="700" fontFamily="Plus Jakarta Sans, sans-serif">
              VIP ♥
            </text>
          </g>
        );
      case 'carta_botanica':
        return (
          <g>
            <path d="M50 82 L50 32" stroke="#4C6B46" strokeWidth="2.4" strokeLinecap="round" />
            <ellipse cx="43" cy="34" rx="4" ry="7" transform="rotate(-20 43 34)" fill="#9D84C7" stroke="#6B4F96" strokeWidth="1.4" />
            <ellipse cx="57" cy="36" rx="4" ry="7" transform="rotate(20 57 36)" fill="#9D84C7" stroke="#6B4F96" strokeWidth="1.4" />
            <ellipse cx="42" cy="48" rx="4" ry="7" transform="rotate(-25 42 48)" fill="#B39CD6" stroke="#6B4F96" strokeWidth="1.4" />
            <ellipse cx="58" cy="50" rx="4" ry="7" transform="rotate(25 58 50)" fill="#B39CD6" stroke="#6B4F96" strokeWidth="1.4" />
            <circle cx="50" cy="24" r="5" fill="#9D84C7" stroke="#6B4F96" strokeWidth="1.4" />
          </g>
        );
      case 'copa_brindis':
        return (
          <g>
            <path d="M35 24 H65 L60 47 C58 55 42 55 40 47 Z" fill="#FDE68A" fillOpacity="0.85" stroke="#9C731D" strokeWidth="2" />
            <line x1="50" y1="53" x2="50" y2="76" stroke="#9C731D" strokeWidth="2.4" />
            <line x1="38" y1="77" x2="62" y2="77" stroke="#9C731D" strokeWidth="2.6" strokeLinecap="round" />
            <circle cx="46" cy="33" r="1.8" fill="#FFFFFF" />
            <circle cx="54" cy="38" r="1.5" fill="#FFFFFF" />
          </g>
        );
      case 'reloj_arena':
        return (
          <g>
            <line x1="32" y1="24" x2="68" y2="24" stroke="#7A5622" strokeWidth="3" strokeLinecap="round" />
            <line x1="32" y1="76" x2="68" y2="76" stroke="#7A5622" strokeWidth="3" strokeLinecap="round" />
            <path d="M36 24 C36 40 48 45 50 50 C52 45 64 40 64 24 Z" fill="#F9E9C8" stroke="#7A5622" strokeWidth="2" />
            <path d="M36 76 C36 60 48 55 50 50 C52 55 64 60 64 76 Z" fill="#E8B85D" fillOpacity="0.55" stroke="#7A5622" strokeWidth="2" />
            <path d="M40 73 H60 L50 61 Z" fill="#C98D2B" />
          </g>
        );
      case 'llave_antigua':
        return (
          <g transform="rotate(-25 50 50)">
            <circle cx="33" cy="50" r="11" fill="#F4D38B" stroke="#8C6321" strokeWidth="2.4" />
            <circle cx="33" cy="50" r="4.5" fill="#FFFFFF" stroke="#8C6321" strokeWidth="1.5" />
            <line x1="44" y1="50" x2="77" y2="50" stroke="#8C6321" strokeWidth="3.2" strokeLinecap="round" />
            <line x1="65" y1="50" x2="65" y2="60" stroke="#8C6321" strokeWidth="2.8" strokeLinecap="round" />
            <line x1="73" y1="50" x2="73" y2="58" stroke="#8C6321" strokeWidth="2.8" strokeLinecap="round" />
          </g>
        );
      case 'brujula':
        return (
          <g>
            <circle cx="50" cy="52" r="26" fill="#F5F0E6" stroke="#1E3A6E" strokeWidth="2.4" />
            <circle cx="50" cy="22" r="4" fill="none" stroke="#1E3A6E" strokeWidth="2" />
            <polygon points="50,33 56,52 50,48 44,52" fill="#9E1F34" />
            <polygon points="50,71 56,52 50,56 44,52" fill="#1E3A6E" />
            <circle cx="50" cy="52" r="3" fill="#D4AF6A" />
          </g>
        );
      case 'ramo_rosas':
        return (
          <g>
            <path d="M36 52 L50 80 L64 52 Z" fill="#F2E4CE" stroke="#8A7050" strokeWidth="1.8" />
            <circle cx="42" cy="42" r="10" fill="#E3657E" stroke="#9E2740" strokeWidth="1.8" />
            <circle cx="58" cy="42" r="10" fill="#F08A9D" stroke="#9E2740" strokeWidth="1.8" />
            <circle cx="50" cy="32" r="11" fill="#D94B68" stroke="#9E2740" strokeWidth="1.8" />
            <path d="M44 63 L56 63" stroke="#8C1D2F" strokeWidth="3" strokeLinecap="round" />
          </g>
        );
      case 'girasol':
        return (
          <g>
            <path d="M50 56 V84" stroke="#4D6644" strokeWidth="2.8" strokeLinecap="round" />
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
              <ellipse
                key={deg}
                cx="50"
                cy="25"
                rx="4.2"
                ry="10"
                fill="#F4C542"
                stroke="#B88214"
                strokeWidth="1.2"
                transform={`rotate(${deg} 50 42)`}
              />
            ))}
            <circle cx="50" cy="42" r="11" fill="#633D22" stroke="#422612" strokeWidth="1.8" />
            <circle cx="47" cy="39" r="1.4" fill="#A6744E" />
            <circle cx="53" cy="44" r="1.4" fill="#A6744E" />
          </g>
        );
      case 'cereza_dulce':
        return (
          <g>
            <path d="M50 22 C43 34 38 46 37 56" fill="none" stroke="#4D6644" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M50 22 C57 34 62 46 63 56" fill="none" stroke="#4D6644" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M50 22 C59 18 67 21 66 28 C59 30 53 27 50 22 Z" fill="#6AA075" stroke="#3F6E4A" strokeWidth="1.6" />
            <circle cx="37" cy="61" r="12" fill="#B81D3A" stroke="#7A0F23" strokeWidth="2" />
            <circle cx="63" cy="62" r="12" fill="#D42A4A" stroke="#7A0F23" strokeWidth="2" />
            <circle cx="33" cy="56" r="2.8" fill="#FCE7EB" fillOpacity="0.7" />
            <circle cx="59" cy="57" r="2.8" fill="#FCE7EB" fillOpacity="0.7" />
          </g>
        );
      case 'pergamino_real':
        return (
          <g>
            <rect x="26" y="24" width="48" height="52" rx="4" fill="#F6ECD5" stroke="#8C6A32" strokeWidth="2" />
            <rect x="22" y="21" width="56" height="8" rx="4" fill="#E8D3A7" stroke="#8C6A32" strokeWidth="1.8" />
            <rect x="22" y="71" width="56" height="8" rx="4" fill="#E8D3A7" stroke="#8C6A32" strokeWidth="1.8" />
            <line x1="35" y1="39" x2="65" y2="39" stroke="#8C6A32" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="35" y1="48" x2="65" y2="48" stroke="#8C6A32" strokeWidth="1.8" strokeLinecap="round" />
            <line x1="35" y1="57" x2="54" y2="57" stroke="#8C6A32" strokeWidth="1.8" strokeLinecap="round" />
            <circle cx="63" cy="62" r="5" fill="#9E1F34" />
          </g>
        );
      case 'origami_grulla':
        return (
          <g>
            <polygon points="50,24 22,42 46,56" fill="#F5CFD8" stroke="#A65E72" strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="50,24 78,42 54,56" fill="#FCE6EC" stroke="#A65E72" strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="46,56 54,56 50,76" fill="#E3AAB9" stroke="#A65E72" strokeWidth="1.8" strokeLinejoin="round" />
            <polygon points="34,49 20,27 29,34" fill="#F5CFD8" stroke="#A65E72" strokeWidth="1.6" strokeLinejoin="round" />
            <polygon points="66,49 80,29 73,37" fill="#E3AAB9" stroke="#A65E72" strokeWidth="1.6" strokeLinejoin="round" />
          </g>
        );
      case 'pluma_tintero':
        return (
          <g>
            <rect x="27" y="54" width="24" height="22" rx="4" fill="#22354D" stroke="#101B29" strokeWidth="2" />
            <rect x="33" y="48" width="12" height="6" rx="1.5" fill="#D4AF6A" stroke="#7A5B21" strokeWidth="1.5" />
            <path d="M40 50 L69 20" stroke="#4A3B2C" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M44 46 C43 32 54 21 71 18 C70 34 59 45 44 46 Z" fill="#F7F1E3" stroke="#8A765E" strokeWidth="1.8" />
          </g>
        );
      case 'constelacion':
        return (
          <g>
            <circle cx="50" cy="50" r="29" fill="#14233C" stroke="#D4AF6A" strokeWidth="2" />
            <polyline points="32,58 43,43 55,50 67,34" fill="none" stroke="#F6E2A8" strokeWidth="1.6" strokeDasharray="2 2" />
            <circle cx="32" cy="58" r="3" fill="#F6E2A8" />
            <circle cx="43" cy="43" r="3.6" fill="#FFFFFF" />
            <circle cx="55" cy="50" r="2.8" fill="#F6E2A8" />
            <circle cx="67" cy="34" r="3.8" fill="#FFFFFF" />
            <circle cx="38" cy="33" r="1.4" fill="#F6E2A8" />
            <circle cx="62" cy="63" r="1.4" fill="#F6E2A8" />
          </g>
        );
      case 'vela_romantica':
        return (
          <g>
            <ellipse cx="50" cy="30" rx="8" ry="12" fill="#FDE68A" fillOpacity="0.45" />
            <path d="M50 22 C54 27 54 33 50 35 C46 33 46 27 50 22 Z" fill="#F59E0B" stroke="#B45309" strokeWidth="1.4" />
            <rect x="38" y="38" width="24" height="34" rx="3" fill="#FAF4E8" stroke="#9C8A70" strokeWidth="2" />
            <ellipse cx="50" cy="74" rx="20" ry="4.5" fill="#D4AF6A" stroke="#7A5B21" strokeWidth="1.6" />
          </g>
        );
      case 'te_matcha':
        return (
          <g>
            <path d="M27 42 H73 C73 62 63 72 50 72 C37 72 27 62 27 42 Z" fill="#E9EFE7" stroke="#3F5E46" strokeWidth="2" />
            <ellipse cx="50" cy="42" rx="23" ry="6" fill="#6AA86D" stroke="#3F5E46" strokeWidth="1.8" />
            <path d="M44 26 C42 21 46 18 45 14" fill="none" stroke="#85A389" strokeWidth="1.8" strokeLinecap="round" />
            <path d="M56 26 C54 21 58 18 57 14" fill="none" stroke="#85A389" strokeWidth="1.8" strokeLinecap="round" />
            <ellipse cx="50" cy="74" rx="24" ry="4.5" fill="#D2C3AA" stroke="#6E5D46" strokeWidth="1.6" />
          </g>
        );
    }
  };

  return (
    <svg
      width={sizePx}
      height={sizePx}
      viewBox="0 0 100 100"
      className="select-none drop-shadow-[0_4px_10px_rgba(0,0,0,0.16)]"
      aria-hidden="true"
    >
      {/* Die-cut sticker white backing */}
      <circle cx="50" cy="50" r="43" fill="#FFFFFF" fillOpacity="0.95" stroke="rgba(23,22,20,0.08)" strokeWidth="1.2" />
      {renderArt()}
    </svg>
  );
};
