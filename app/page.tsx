'use client';

import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { ChangeEvent, FormEvent, MouseEvent as ReactMouseEvent } from 'react';
import dynamic from 'next/dynamic';
import type { MapHandle as LeafletMap } from '@/components/MapView';
import { supabase, isSupabaseConfigured, catOwnerStorageKey, uploadCatPhotos, deleteCatPhotos } from '@/lib/supabase';
import type { CardLang } from '@/lib/catCard';
import PhotoCropper from '@/components/PhotoCropper';
import type { MapPin } from '@/components/MapView';
import CatFeedback from '@/components/CatFeedback';
import Mascot from '@/components/Mascot';
import AppIcon from '@/components/AppIcon';
import MapGuide from '@/components/MapGuide';
import { getCatName, catNameNote } from '@/lib/catNames';
import InstallApp from '@/components/InstallApp';
const ShareStudio = dynamic(() => import('@/components/ShareStudio'), { ssr: false });
import { translateContent, translationNotice } from '@/lib/translation';
import { tr } from '@/lib/uiText';
import { X } from '@/lib/extraI18n';

/* ────────────────────────────── Map (client only) ────────────────────────────── */

// แผนที่ทั้งก้อนโหลดครั้งเดียว และเริ่มดาวน์โหลดทันทีที่ไฟล์หน้านี้ถูกโหลด (ไม่รอ hydrate)
const MapView = dynamic(() => import('@/components/MapView'), {
  ssr: false,
  loading: () => (
    <div className="w-full h-full bg-[var(--color-bg)] flex flex-col items-center justify-center gap-3">
      <div className="w-10 h-10 border-4 border-[var(--color-brand)] border-t-transparent rounded-full animate-spin" />
      <p className="text-[var(--color-muted-readable)] text-xs font-bold tracking-widest uppercase">Loading Map...</p>
    </div>
  ),
});
if (typeof window !== 'undefined') void import('@/components/MapView');

/* ────────────────────────────── Types & constants ────────────────────────────── */

type BellyStatus = 'safe' | 'caution' | 'danger';
type CollarStatus = 'stray' | 'collared';
type FilterType = 'all' | BellyStatus | CollarStatus | 'collected';

const LANGUAGE_OPTIONS: { id: CardLang; label: string }[] = [
  { id: 'th', label: ' ไทย' },
  { id: 'en', label: ' English' },
  { id: 'zh', label: ' 中文' },
  { id: 'ja', label: ' 日本語' },
  { id: 'ko', label: ' 한국어' },
];

const UI: Record<CardLang, {
  all: string; safe: string; caution: string; danger: string; stray: string; collared: string;
  viewAll: string; scan: string; scanning: string; found: string; catsFound: string;
  navigate: string; card: string; edit: string; discoveredBy: string; anonymous: string;
  close: string; saveShare: string; saveImage: string; shareInstagram: string; ready: string; building: string; shareHint: string;
  cancel: string; moveSearch: string; search: string; confirmLocation: string; addCat: string; editCat: string;
  photoLabel: string; name: string; namePlaceholder: string; location: string; locationPlaceholder: string;
  coordinates: string; locationSet: string; currentLocation: string; searchPin: string; collarStatus: string;
  strayCat: string; homeCat: string; bellyLevel: string; discoverer: string; optional: string; nameInstagram: string;
  details: string; detailsPlaceholder: string; saveEdit: string; saveCat: string; loading: string; empty: string;
}> = {
  th: { all:'เหมียวทั้งหมด', safe:' เฟรนลี่', caution:' พร้อมสวบ', danger:' โขด', stray:' เหมียวจร', collared:' มีบ้าน', viewAll:'ดูทั้งหมด', scan:'หาแมวใกล้ฉัน', scanning:' กำลังสแกนรอบๆ...', found:' พบแมว', catsFound:'ตัว ในรัศมี 3 กม.', navigate:' นำทาง', card:' การ์ด', edit:'แก้ไข', discoveredBy:'ชื่อพี่ๆที่เจอ', anonymous:'ทาสแมวนิรนาม', close:'ปิด', saveShare:'เซฟ & แชร์', saveImage:'บันทึกรูป', shareInstagram:'แชร์ไป Instagram Story', ready:'การ์ดเหมียวพร้อมแล้ว !', building:'กำลังสร้างการ์ดเหมียว...', shareHint:'กดปุ่มด้านล่างเพื่อบันทึกหรือแชร์รูปการ์ด', cancel:'ยกเลิก', moveSearch:'เลื่อนหรือค้นหาสถานที่', search:'ค้นหา', confirmLocation:'ยืนยันพิกัดนี้', addCat:'เพิ่มแมวที่พบ', editCat:'แก้ไขข้อมูล (ได้ครั้งเดียว)', photoLabel:' รูปถ่ายน้องแมว (สูงสุด 3 รูป • ครอปเป็นจัตุรัส)', name:'ชื่อเรียก', namePlaceholder:'เช่น เจ้าส้ม', location:'สถานที่เจอ', locationPlaceholder:'เช่น หน้าคาเฟ่', coordinates:'ระบุพิกัด', locationSet:'ระบุตำแหน่งแล้ว', currentLocation:'ตำแหน่งปัจจุบัน', searchPin:' ค้นหา / ปักหมุดเอง', collarStatus:'สถานะน้องเหมียว', strayCat:'เหมียวจร', homeCat:'เหมียวมีบ้าน', bellyLevel:'ระดับความโขด', discoverer:'ชื่อพี่ๆที่เจอ', optional:'- ไม่บังคับ', nameInstagram:'ชื่อ/ไอจี', details:'คำอธิบายเพิ่มเติม', detailsPlaceholder:'รายละเอียดเพิ่มเติม...', saveEdit:'บันทึกการแก้ไข', saveCat:'บันทึกแมว', loading:'กำลังโหลด...', empty:'ยังไม่มีเหมียวในหมวดนี้' },
  en: { all:'All Cats ', safe:' Friendly', caution:' Ready to chomp', danger:' Spicy', stray:' Stray', collared:' Owned cat', viewAll:'View all', scan:'Find nearby cats', scanning:' Scanning nearby...', found:' Found', catsFound:'cats within 3 km', navigate:' Navigate', card:' Card', edit:'Edit', discoveredBy:'Discovered by', anonymous:'Anonymous human', close:'Close', saveShare:'Save & Share', saveImage:'Save image', shareInstagram:'Share to Instagram Story', ready:'Cat card is ready!', building:'Building cat card...', shareHint:'Save or share the card image below', cancel:'Cancel', moveSearch:'Move or search for a place', search:'Search', confirmLocation:'Confirm this location', addCat:'Add a cat', editCat:'Edit cat (one time only)', photoLabel:' Cat photos (max 3 • square crop)', name:'Name', namePlaceholder:'e.g. Orange', location:'Location found', locationPlaceholder:'e.g. Café front', coordinates:'Coordinates', locationSet:'Location set', currentLocation:'Current location', searchPin:' Search / pin manually', collarStatus:'Cat status', strayCat:'Stray', homeCat:'Owned cat', bellyLevel:'Grumpiness level', discoverer:'Discovered by', optional:'- optional', nameInstagram:'Name / Instagram', details:'Additional details', detailsPlaceholder:'Additional details...', saveEdit:'Save changes', saveCat:'Add Cat', loading:'Loading...', empty:'No cats in this category' },
  zh: { all:'所有猫咪 ', safe:' 友善', caution:' 不可预测', danger:' 请勿触摸', stray:' 流浪猫', collared:' 有主人', viewAll:'查看全部', scan:'寻找附近的猫', scanning:' 正在扫描附近...', found:' 发现', catsFound:'只猫，半径 3 公里内', navigate:' 导航', card:' 卡片', edit:'编辑', discoveredBy:'发现者', anonymous:'匿名铲屎官', close:'关闭', saveShare:'保存并分享', saveImage:'保存图片', shareInstagram:'分享到 Instagram Story', ready:'猫咪卡片已准备好！', building:'正在生成猫咪卡片...', shareHint:'点击下方按钮保存或分享卡片', cancel:'取消', moveSearch:'移动地图或搜索地点', search:'搜索', confirmLocation:'确认此位置', addCat:'添加猫咪', editCat:'编辑信息（只能一次）', photoLabel:' 猫咪照片（最多 3 张 • 方形裁剪）', name:'名字', namePlaceholder:'例如：小橘', location:'发现地点', locationPlaceholder:'例如：咖啡店门口', coordinates:'位置', locationSet:'已定位', currentLocation:'当前位置', searchPin:' 搜索 / 手动标记', collarStatus:'猫咪状态', strayCat:'流浪猫', homeCat:'有主人', bellyLevel:'肚肚等级', discoverer:'发现者', optional:'- 可选', nameInstagram:'姓名 / Instagram', details:'更多描述', detailsPlaceholder:'更多信息...', saveEdit:'保存修改', saveCat:'添加猫咪', loading:'加载中...', empty:'此分类没有猫咪' },
  ja: { all:'すべての猫 ', safe:' フレンドリー', caution:' 気まぐれ', danger:' お腹NG', stray:' 野良猫', collared:' 飼い猫', viewAll:'すべて見る', scan:'近くの猫を探す', scanning:' 周辺をスキャン中...', found:' 発見', catsFound:'匹・半径3km以内', navigate:' ナビ', card:' カード', edit:'編集', discoveredBy:'発見者', anonymous:'匿名の飼い主', close:'閉じる', saveShare:'保存＆シェア', saveImage:'画像を保存', shareInstagram:'Instagramストーリーへシェア', ready:'猫カードの準備完了！', building:'猫カードを作成中...', shareHint:'下のボタンから保存またはシェアできます', cancel:'キャンセル', moveSearch:'地図を動かすか場所を検索', search:'検索', confirmLocation:'この場所を確定', addCat:'猫を追加', editCat:'情報を編集（1回のみ）', photoLabel:' 猫の写真（最大3枚 • 正方形クロップ）', name:'名前', namePlaceholder:'例：ミカン', location:'発見場所', locationPlaceholder:'例：カフェ前', coordinates:'位置', locationSet:'位置を設定済み', currentLocation:'現在地', searchPin:' 検索 / 手動でピン', collarStatus:'猫の状態', strayCat:'野良猫', homeCat:'飼い猫', bellyLevel:'お腹レベル', discoverer:'発見者', optional:'- 任意', nameInstagram:'名前 / Instagram', details:'詳しい説明', detailsPlaceholder:'追加情報...', saveEdit:'変更を保存', saveCat:'猫を追加', loading:'読み込み中...', empty:'このカテゴリーに猫はいません' },
  ko: { all:'모든 고양이 ', safe:' 친화적', caution:' 예측 불가', danger:' 배 만지지 마세요', stray:' 길고양이', collared:' 집고양이', viewAll:'전체 보기', scan:'주변 고양이 찾기', scanning:' 주변을 스캔 중...', found:' 발견', catsFound:'마리 · 반경 3km', navigate:' 길찾기', card:' 카드', edit:'수정', discoveredBy:'발견자', anonymous:'익명의 집사', close:'닫기', saveShare:'저장 & 공유', saveImage:'이미지 저장', shareInstagram:'Instagram 스토리로 공유', ready:'고양이 카드 준비 완료!', building:'고양이 카드 만드는 중...', shareHint:'아래 버튼으로 카드를 저장하거나 공유하세요', cancel:'취소', moveSearch:'지도를 이동하거나 장소 검색', search:'검색', confirmLocation:'이 위치로 확정', addCat:'고양이 추가', editCat:'정보 수정 (1회만)', photoLabel:' 고양이 사진 (최대 3장 • 정사각형 크롭)', name:'이름', namePlaceholder:'예: 오렌지', location:'발견 장소', locationPlaceholder:'예: 카페 앞', coordinates:'위치', locationSet:'위치 설정 완료', currentLocation:'현재 위치', searchPin:' 검색 / 직접 핀 지정', collarStatus:'고양이 상태', strayCat:'길고양이', homeCat:'집고양이', bellyLevel:'배 레벨', discoverer:'발견자', optional:'- 선택사항', nameInstagram:'이름 / 인스타그램', details:'추가 설명', detailsPlaceholder:'추가 정보...', saveEdit:'수정 저장', saveCat:'고양이 추가', loading:'불러오는 중...', empty:'이 카테고리에는 고양이가 없습니다' },
};

interface CatData {
  id: number;
  name: string;
  name_en?: string | null;
  location: string;
  lat: number;
  lng: number;
  belly_status: BellyStatus;
  collar_status?: CollarStatus;
  belly_text: string;
  details: string;
  photo_urls?: string[] | null;
  discovered_by?: string;
  likes_count?: number;
  edit_count?: number;
  translations?: CatTranslations | null;
  last_seen_at?: string | null;
  seen_count?: number | null;
  vote_safe?: number | null;
  vote_caution?: number | null;
  vote_danger?: number | null;
}

type LocalizedFields = { location?: string; details?: string; belly_text?: string; name?: string; name_meaning?: string };
type CatTranslations = Partial<Record<Exclude<CardLang, 'th'>, LocalizedFields>>;

interface GeoResult {
  lat: string;
  lon: string;
  display_name: string;
}

const STATUS_CONFIG: Record<BellyStatus, { label: string; text: string; emoji: string; ring: string; bg: string }> = {
  safe: { label: 'SAFE ZONE', text: 'เฟรนลี่ ดูอารมณ์น้องก่อนจก', emoji: '', ring: '#52B788', bg: 'rgba(82, 183, 136, 0.15)' },
  caution: { label: 'CAUTION ZONE', text: 'ดูอารมณ์น้องก่อน อย่าฝืนสัมผัส', emoji: '', ring: '#F4CB43', bg: 'rgba(244, 203, 67, 0.20)' },
  danger: { label: 'DANGER ZONE', text: 'ห้ามจกพุงเด็ดขาด!', emoji: '', ring: '#E65353', bg: 'rgba(230, 83, 83, 0.13)' },
};

const FILTER_TABS: { id: FilterType; label: string }[] = [
  { id: 'all', label: 'ทั้งหมด ' },
  { id: 'safe', label: ' เฟรนลี่' },
  { id: 'caution', label: ' พร้อมสวบ' },
  { id: 'danger', label: ' โขด' },
  { id: 'stray', label: ' เหมียวจร' },
  { id: 'collared', label: ' มีบ้าน' },
];


function getStatusConfig(lang: CardLang, status: BellyStatus) {
  const base = STATUS_CONFIG[status];
  const labels: Record<CardLang, Record<BellyStatus, { label: string; text: string }>> = {
    th: { safe:{label:'เฟรนลี่',text:'เฟรนลี่ ดูอารมณ์น้องก่อนจก'}, caution:{label:'พร้อมสวบ',text:'พร้อมสวบ! ดูอารมณ์น้องก่อน อย่าฝืนสัมผัส'}, danger:{label:'โขด',text:'โขดแล้ว! ห้ามจกพุง'} },
    en: { safe:{label:'FRIENDLY',text:'Usually friendly'}, caution:{label:'READY TO CHOMP',text:'Give them space — watch for swats'}, danger:{label:'SPICY',text:'Do not touch the belly!'} },
    zh: { safe:{label:'FRIENDLY',text:'可以摸肚肚，喜欢被挠'}, caution:{label:'READY TO CHOMP',text:'可以轻摸，小心猫拳'}, danger:{label:'SPICY',text:'绝对不要摸肚子！'} },
    ja: { safe:{label:'FRIENDLY',text:'お腹をなでてもOK'}, caution:{label:'READY TO CHOMP',text:'少しだけ、猫パンチ注意'}, danger:{label:'SPICY',text:'お腹は絶対に触らないで！'} },
    ko: { safe:{label:'FRIENDLY',text:'배를 쓰다듬어도 좋아요'}, caution:{label:'READY TO CHOMP',text:'살짝만, 냥펀치 주의'}, danger:{label:'SPICY',text:'배는 절대 만지지 마세요!'} },
  };
  return { ...base, ...labels[lang][status] };
}

const MAX_PHOTOS = 3;
const DEFAULT_CENTER: [number, number] = [18.7883, 98.9853];
const LIKES_STORAGE_KEY = 'bellydontbully_liked_cats';
const OWNER_STORAGE_KEY = catOwnerStorageKey;
const CAT_COLUMNS = 'id,name,name_en,location,lat,lng,belly_status,collar_status,belly_text,details,photo_urls,discovered_by,likes_count,edit_count,translations';
// คอลัมน์ใหม่ (ต้องรัน supabase/2026-10-26_features.sql ก่อน) — ถ้ายังไม่รัน จะ fallback ไปใช้ CAT_COLUMNS อัตโนมัติ
const CAT_COLUMNS_EXT = `${CAT_COLUMNS},last_seen_at,seen_count,vote_safe,vote_caution,vote_danger`;
const PIN_COLUMNS = 'id,lat,lng,belly_status,collar_status'; // เฟส 1: เบาพอจะวาดหมุดได้ทันที
const PIN_COLUMNS_EXT = `${PIN_COLUMNS},last_seen_at`;
const COLLECTED_STORAGE_KEY = 'bellydontbully_collected';
const SEEN_STORAGE_KEY = 'bellydontbully_seen_at';
const VOTES_STORAGE_KEY = 'bellydontbully_votes';
const POS_STORAGE_KEY = 'bellydontbully_last_pos';
const SEEN_COOLDOWN_MS = 6 * 3600 * 1000; // กด "ยังเจออยู่" ซ้ำตัวเดิมได้ทุก 6 ชม.
// ปัดพิกัดของ "เหมียวมีบ้าน" ที่ ~100 ม. ตอนบันทึก (ปิดได้ด้วยการเปลี่ยนเป็น false)
const FUZZ_COLLARED_COORDS = true;

/* ────────────────────────────── Helpers ────────────────────────────── */

// สมการ Haversine คำนวณระยะทางระหว่างพิกัด 2 จุด (กิโลเมตร)
function getDistanceKM(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = (lat2 - lat1) * (Math.PI / 180);
  const dLon = (lon2 - lon1) * (Math.PI / 180);
  const a = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

// crypto.randomUUID ใช้ไม่ได้บน http (ไม่ใช่ https) จึงมี fallback
function makeToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (ch) => {
    const r = (Math.random() * 16) | 0;
    return (ch === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

function matchesFilter(c: { id: number; belly_status: BellyStatus; collar_status?: CollarStatus }, f: FilterType, collected: Record<number, boolean>) {
  if (f === 'all') return true;
  if (f === 'collected') return !!collected[c.id];
  if (f === 'safe' || f === 'caution' || f === 'danger') return c.belly_status === f;
  if (f === 'stray') return !c.collar_status || c.collar_status === 'stray';
  return c.collar_status === 'collared';
}

// เริ่มแผนที่ที่ตำแหน่งล่าสุดที่เคยได้ (ไม่ต้องรอ GPS แล้วกระโดด)
function readCachedCenter(): [number, number] {
  if (typeof window === 'undefined') return DEFAULT_CENTER;
  try {
    const raw = localStorage.getItem(POS_STORAGE_KEY);
    if (raw) {
      const p = JSON.parse(raw);
      if (Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1])) return [p[0], p[1]];
    }
  } catch {}
  return DEFAULT_CENTER;
}

function fuzzCoord(v: number, collar: CollarStatus): number {
  if (!FUZZ_COLLARED_COORDS || collar !== 'collared') return v;
  return Math.round(v * 1000) / 1000;
}

// ย้ายคะแนนโหวต: +1 ให้ตัวเลือกใหม่ -1 จากตัวเลือกเดิมของเครื่องนี้
function applyVote<T extends { vote_safe?: number | null; vote_caution?: number | null; vote_danger?: number | null }>(c: T, next: BellyStatus, prev?: BellyStatus): T {
  const adj = (key: BellyStatus, cur?: number | null) => Math.max(0, (cur ?? 0) + (next === key ? 1 : 0) - (prev === key ? 1 : 0));
  return { ...c, vote_safe: adj('safe', c.vote_safe), vote_caution: adj('caution', c.vote_caution), vote_danger: adj('danger', c.vote_danger) };
}

/* ────────────────────────────── Small shared components ────────────────────────────── */

function PhotoCarousel({ photos, alt, onOpen }: { photos: string[]; alt: string; onOpen?: (index: number) => void }) {
  const [index, setIndex] = useState(0);
  const total = photos.length;
  const safeIndex = index < total ? index : 0;

  if (total === 0) return <div className="w-full h-full bg-[var(--color-bg)] flex items-center justify-center"><Mascot size={82}/></div>;

  const go = (e: ReactMouseEvent, delta: number) => { e.stopPropagation(); setIndex((safeIndex + delta + total) % total); };

  return (
    <div className="relative w-full h-full bg-[var(--color-bg)]">
      <img
        src={photos[safeIndex]}
        alt={alt}
        onClick={() => onOpen?.(safeIndex)}
        className="w-full h-full object-cover cursor-zoom-in"
        loading="lazy"
      />
      {total > 1 && (
        <>
          <button type="button" onClick={(e) => go(e, -1)} aria-label="รูปก่อนหน้า" className="absolute left-1 top-1/2 -translate-y-1/2 w-7 h-7 bg-[#0B0B0D]/60 text-white rounded-full text-xs flex items-center justify-center font-bold cursor-pointer">‹</button>
          <button type="button" onClick={(e) => go(e, 1)} aria-label="รูปถัดไป" className="absolute right-1 top-1/2 -translate-y-1/2 w-7 h-7 bg-[#0B0B0D]/60 text-white rounded-full text-xs flex items-center justify-center font-bold cursor-pointer">›</button>
          <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex gap-1 pointer-events-none">
            {photos.map((_, i) => (
              <span key={i} className={`h-1.5 rounded-full transition-all ${i === safeIndex ? 'w-4 bg-white' : 'w-1.5 bg-white/50'}`} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

// ดูรูปเต็มจอ: ปัดซ้าย/ขวา, กดลูกศร, Esc เพื่อปิด
function PhotoLightbox({ photos, startIndex, onClose }: { photos: string[]; startIndex: number; onClose: () => void }) {
  const total = photos.length;
  const [index, setIndex] = useState(startIndex < total ? startIndex : 0);
  const touchX = useRef<number | null>(null);
  const go = useCallback((d: number) => setIndex((i) => (i + d + total) % total), [total]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowLeft') go(-1);
      else if (e.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go, onClose]);

  return (
    <div
      className="fixed inset-0 z-[9999999] bg-black/95 flex items-center justify-center animate-fade-in"
      onClick={onClose}
      onTouchStart={(e) => { touchX.current = e.touches[0].clientX; }}
      onTouchEnd={(e) => {
        if (touchX.current === null || total < 2) return;
        const dx = e.changedTouches[0].clientX - touchX.current;
        touchX.current = null;
        if (Math.abs(dx) > 50) go(dx > 0 ? -1 : 1);
      }}
    >
      <img
        src={photos[index]}
        alt=""
        onClick={(e) => e.stopPropagation()}
        className="max-w-full max-h-full object-contain select-none"
        draggable={false}
      />
      <button
        type="button"
        onClick={(e) => { e.stopPropagation(); onClose(); }}
        aria-label="Close"
        className="absolute right-4 w-11 h-11 rounded-full bg-black/70 text-white font-bold cursor-pointer"
        style={{ top: 'max(1rem, env(safe-area-inset-top))' }}
      >✕</button>
      {total > 1 && (
        <>
          <button type="button" onClick={(e) => { e.stopPropagation(); go(-1); }} aria-label="รูปก่อนหน้า" className="absolute left-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/70 text-white text-xl font-bold cursor-pointer">‹</button>
          <button type="button" onClick={(e) => { e.stopPropagation(); go(1); }} aria-label="รูปถัดไป" className="absolute right-3 top-1/2 -translate-y-1/2 w-11 h-11 rounded-full bg-black/70 text-white text-xl font-bold cursor-pointer">›</button>
          <div className="absolute left-1/2 -translate-x-1/2 text-white text-xs font-bold bg-black/70 px-3 py-1 rounded-full" style={{ bottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}>
            {index + 1} / {total}
          </div>
        </>
      )}
    </div>
  );
}

function CollarBadge({ collar, overlay = false, lang = 'th' }: { collar?: CollarStatus; overlay?: boolean; lang?: CardLang }) {
  const collared = collar === 'collared';
  const tone = overlay
    ? collared
      ? 'bg-[#0B0B0D]/75 backdrop-blur-sm text-[#FF913D] border-[#FF913D]/40 px-2 py-1 rounded-full text-[10px]'
      : 'bg-[#0B0B0D]/75 backdrop-blur-sm text-[#D4D4DA] border-white/15 px-2 py-1 rounded-full text-[10px]'
    : collared
      ? 'bg-[var(--color-brand)]/15 text-[var(--color-accent-text)] border-[var(--color-brand)]/30 px-2 py-0.5 rounded-md text-[10px]'
      : 'bg-[var(--color-subtle)] text-[var(--color-text)] border-[var(--color-line)] px-2 py-0.5 rounded-md text-[10px]';
  return <span className={`${tone} border font-bold shrink-0 whitespace-nowrap`}>{collared ? UI[lang].collared : UI[lang].stray}</span>;
}

/* ────────────────────────────── Page ────────────────────────────── */

export default function Home() {
  const mapRef = useRef<LeafletMap | null>(null);
  const pendingFlyRef = useRef<[number, number] | null>(null);
  const userMovedRef = useRef(false); // ผู้ใช้ลากแผนที่เองแล้ว → GPS มาทีหลังจะไม่ดึงกลับ
  const deepLinkRef = useRef<number | null>(null); // ?cat=ID จากลิงก์แชร์
  const flashTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const photoPreviewsRef = useRef<string[]>([]);
  const scanTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [mapCenter, setMapCenter] = useState<[number, number]>(readCachedCenter);

  const [cats, setCats] = useState<CatData[]>([]);
  const [loadingCats, setLoadingCats] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [loadVersion, setLoadVersion] = useState(0);
  const pendingFeedback = useRef(new Set<string>());
  const [pins, setPins] = useState<MapPin[]>([]); // เฟส 1: ข้อมูลเบาๆ สำหรับวาดหมุดก่อนข้อมูลเต็มมา
  const [featuresReady, setFeaturesReady] = useState(false); // true = รัน SQL migration แล้ว
  const [mapReady, setMapReady] = useState(false);
  const [collected, setCollected] = useState<Record<number, boolean>>({});
  const [seenAt, setSeenAt] = useState<Record<number, number>>({});
  const [myVotes, setMyVotes] = useState<Record<number, BellyStatus>>({});
  const [listQuery, setListQuery] = useState('');
  const [flash, setFlash] = useState<string | null>(null);
  const [lang, setLang] = useState<CardLang>('th');
  const ui = UI[lang];
  const [likedCats, setLikedCats] = useState<Record<number, boolean>>({});

  // เหมียวที่เครื่องนี้เป็นคนเพิ่ม: { catId: ownerToken }
  const [myCats, setMyCats] = useState<Record<number, string>>({});
  const [editingCat, setEditingCat] = useState<CatData | null>(null);

  const [selectedFilter, setSelectedFilter] = useState<FilterType>('all');
  const [showForm, setShowForm] = useState(false);
  const [showList, setShowList] = useState(false);
  const [showMore,setShowMore]=useState(false);
  const [areaIds,setAreaIds]=useState<number[]|null>(null);

  // Bottom sheet แทน Popup
  const [activeId, setActiveId] = useState<number | null>(null);
  const activeCat = useMemo(() => cats.find((c) => c.id === activeId) ?? null, [cats, activeId]);

  const [shareCat, setShareCat] = useState<CatData | null>(null);
  // ดูรูปใหญ่
  const [lightbox, setLightbox] = useState<{ photos: string[]; index: number } | null>(null);

  const [saving, setSaving] = useState(false);
  const submitLock = useRef(false);
  const [locating, setLocating] = useState(false);

  // States for Radar Scan
  const [isScanning, setIsScanning] = useState(false);
  const [scannedResultCount, setScannedResultCount] = useState<number | null>(null);

  // States for Location Search (Pick Location)
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<GeoResult[]>([]);
  const [isSearchingLoc, setIsSearchingLoc] = useState(false);

  const [name, setName] = useState('');
  const [englishName, setEnglishName] = useState('');
  const [locationName, setLocationName] = useState('');
  const [bellyStatus, setBellyStatus] = useState<BellyStatus>('safe');
  const [collarStatus, setCollarStatus] = useState<CollarStatus>('stray');
  const [details, setDetails] = useState('');
  const [discoveredBy, setDiscoveredBy] = useState('');
  const [translations, setTranslations] = useState<CatTranslations>({});
  

  const [lat, setLat] = useState('');
  const [lng, setLng] = useState('');
  const [hasLocation, setHasLocation] = useState(false);

  const [pickingLocation, setPickingLocation] = useState(false);

  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [photoPreviews, setPhotoPreviews] = useState<string[]>([]);
  const [keptPhotoUrls, setKeptPhotoUrls] = useState<string[]>([]); // รูปเดิมที่ยังเก็บไว้ตอนแก้ไข
  const [cropQueue, setCropQueue] = useState<File[]>([]); // รูปที่รอครอป
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleMapReady = useCallback((map: LeafletMap) => {
    mapRef.current = map;
    setMapReady(true);
    if (pendingFlyRef.current) {
      map.setView(pendingFlyRef.current, 15, { animate: true });
      pendingFlyRef.current = null;
    }
  }, []);

  const handleUserMove = useCallback(() => { userMovedRef.current = true; }, []);

  const closeSheet = useCallback(() => setActiveId(null), []);

  useEffect(() => {
    // ลิงก์แชร์ /cat/[id] พาเข้ามาที่ /?cat=ID
    try {
      const p = new URLSearchParams(window.location.search).get('cat');
      if (p && /^\d{1,12}$/.test(p)) deepLinkRef.current = Number(p);
    } catch {}

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords: [number, number] = [pos.coords.latitude, pos.coords.longitude];
          try { localStorage.setItem(POS_STORAGE_KEY, JSON.stringify(coords)); } catch {}
          if (deepLinkRef.current != null || userMovedRef.current) return; // กำลังดูที่อื่นอยู่ ไม่ดึงแผนที่กลับ
          const map = mapRef.current;
          if (!map) { setMapCenter(coords); pendingFlyRef.current = coords; return; }
          const c = map.getCenter();
          if (getDistanceKM(c.lat, c.lng, coords[0], coords[1]) < 0.2) return; // ใกล้อยู่แล้ว ไม่ต้องกระโดด
          map.setView(coords, 15, { animate: true });
        },
        () => console.log('User location denied, using default center.'),
        // ความแม่นยำปกติ + ใช้ตำแหน่งที่แคชไว้ได้ 5 นาที → ได้ค่าเร็วกว่า high accuracy มาก
        { enableHighAccuracy: false, timeout: 8000, maximumAge: 5 * 60 * 1000 }
      );
    }

    const readJSON = <T,>(key: string, set: (v: T) => void) => {
      try { const raw = localStorage.getItem(key); if (raw) set(JSON.parse(raw) as T); } catch (e) { console.error(e); }
    };
    readJSON<Record<number, boolean>>(LIKES_STORAGE_KEY, setLikedCats);
    readJSON<Record<number, string>>(OWNER_STORAGE_KEY, setMyCats);
    readJSON<Record<number, boolean>>(COLLECTED_STORAGE_KEY, setCollected);
    readJSON<Record<number, number>>(SEEN_STORAGE_KEY, setSeenAt);
    readJSON<Record<number, BellyStatus>>(VOTES_STORAGE_KEY, setMyVotes);
    setLoadingCats(true); setLoadError(false);
    if (!isSupabaseConfigured || !supabase) {
      setLoadError(true);
      setLoadingCats(false);
      return;
    }

    const sb = supabase;
    let cancelled = false;

    // ลองคอลัมน์ใหม่ก่อน ถ้ายังไม่ได้รัน SQL ก็ถอยไปใช้คอลัมน์เดิม (เว็บไม่พัง)
    async function fetchRows<T>(extCols: string, baseCols: string) {
      const q = (cols: string) => sb.from('cats').select(cols).order('id', { ascending: false });
      let res = await q(extCols);
      let ext = true;
      if (res.error) { ext = false; res = await q(baseCols); }
      return { data: res.data as unknown as T[] | null, error: res.error, ext };
    }

    // เฟส 1 (เบา) กับ เฟส 2 (เต็ม) ยิงพร้อมกัน: หมุดขึ้นก่อน รายละเอียดตามมา
    fetchRows<MapPin>(PIN_COLUMNS_EXT, PIN_COLUMNS).then(({ data }) => {
      if (!cancelled && data) setPins(data);
    });
    fetchRows<CatData>(CAT_COLUMNS_EXT, CAT_COLUMNS).then(({ data, error, ext }) => {
      if (cancelled) return;
      if (error) { setLoadError(true); console.error('โหลดข้อมูลแมวไม่สำเร็จ:', error.message, error); }
      else if (data) { setCats(data); setFeaturesReady(ext); }
      setLoadingCats(false);
    });

    return () => { cancelled = true; };
  }, [loadVersion]);

  // เก็บ blob URL ล่าสุดไว้ revoke ตอนปิดหน้า (ห้าม revoke ทุกครั้งที่ photoPreviews เปลี่ยน ไม่งั้นรูปที่ยังแสดงอยู่จะพัง)
  useEffect(() => { photoPreviewsRef.current = photoPreviews; }, [photoPreviews]);
  useEffect(() => {
    return () => {
      photoPreviewsRef.current.forEach((url) => URL.revokeObjectURL(url));
      if (scanTimerRef.current) clearTimeout(scanTimerRef.current);
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    };
  }, []);

  // ฟังก์ชันค้นหาสถานที่ผ่าน OpenStreetMap
  const handleSearchLocation = async (e: FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearchingLoc(true);
    try {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&countrycodes=th&limit=5`);
      if (!res.ok) throw new Error(`search failed: ${res.status}`);
      const data = (await res.json()) as GeoResult[];
      setSearchResults(data);
    } catch (err) {
      console.error(err);
      setSearchResults([]);
    }
    setIsSearchingLoc(false);
  };

  const jumpToLocation = (newLat: string, newLng: string, displayName: string) => {
    const latNum = parseFloat(newLat);
    const lonNum = parseFloat(newLng);
    if (mapRef.current) {
      mapRef.current.flyTo([latNum, lonNum], 17, { animate: true, duration: 1.5 });
    }
    setSearchQuery(displayName);
    setSearchResults([]);
  };

  // ฟังก์ชันสแกนหาแมว
  const handleRadarScan = () => {
    const map = mapRef.current;
    if (!map || isScanning) return;
    setIsScanning(true);
    setScannedResultCount(null);

    // จำลองเวลาสแกน 2.5 วินาที
    scanTimerRef.current = setTimeout(() => {
      const center = map.getCenter();
      // คำนวณหาแมวในรัศมี 3 กม.
      const nearbyCats = cats.filter((c) => getDistanceKM(center.lat, center.lng, c.lat, c.lng) <= 3);

      setIsScanning(false);
      setScannedResultCount(nearbyCats.length);
      setAreaIds(nearbyCats.filter(c=>matchesFilter(c,selectedFilter,collected)).sort((a,b)=>getDistanceKM(center.lat,center.lng,a.lat,a.lng)-getDistanceKM(center.lat,center.lng,b.lat,b.lng)).map(c=>c.id));
      setListQuery('');setShowList(true);

      // ซ่อนแจ้งเตือนอัตโนมัติ
      toastTimerRef.current = setTimeout(() => setScannedResultCount(null), 5000);
    }, 2500);
  };

  const filteredCats = useMemo(() => cats.filter((c) => matchesFilter(c, selectedFilter, collected)), [cats, selectedFilter, collected]);

  // หมุดบนแผนที่: ใช้ข้อมูลเบา (pins) ไปก่อน พอข้อมูลเต็มมาก็สลับใช้ cats
  const mapPins = useMemo<MapPin[]>(() => {
    const source: MapPin[] = cats.length > 0 ? cats : pins;
    return source.filter((c) => matchesFilter(c, selectedFilter, collected));
  }, [cats, pins, selectedFilter, collected]);

  // แตะหมุด: เปิด sheet แล้วเลื่อนแผนที่ให้หมุดอยู่เหนือ sheet
  const handleMarkerClick = useCallback((pin: MapPin) => {
    setActiveId(pin.id);
    const map = mapRef.current;
    if (!map) return;
    const zoom = Math.max(map.getZoom(), 16);
    map.focusPin([pin.lat, pin.lng], zoom);
  }, []);

  const handleUseMyLocation = () => {
    if (!navigator.geolocation) return alert('GPS is not supported');
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLat(pos.coords.latitude.toFixed(6));
        setLng(pos.coords.longitude.toFixed(6));
        setHasLocation(true);
        setLocating(false);
      },
      () => { setLocating(false); alert('Could not get your location. Please choose a point on the map.'); },
      { enableHighAccuracy: true }
    );
  };

  const confirmPickedLocation = () => {
    // อ่านจุดกึ่งกลางแผนที่ตอนกดยืนยันเท่านั้น (ไม่ต้อง setState ทุกเฟรมที่ลาก → หน้าไม่กระตุก)
    const c = mapRef.current?.getCenter();
    if (c) {
      setLat(c.lat.toFixed(6));
      setLng(c.lng.toFixed(6));
      setHasLocation(true);
    }
    setPickingLocation(false);
    setShowForm(true);
  };

  const handlePhotoSelect = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selected.length === 0) return;
    const remaining = MAX_PHOTOS - keptPhotoUrls.length - photoFiles.length;
    if (remaining <= 0) return;
    setCropQueue(selected.slice(0, remaining)); // ส่งเข้าตัวครอปทีละรูป
  };

  // เรียกเมื่อครอปเสร็จ 1 รูป
  const handleCropped = (file: File) => {
    setPhotoFiles((prev) => [...prev, file]);
    setPhotoPreviews((prev) => [...prev, URL.createObjectURL(file)]);
    setCropQueue((q) => q.slice(1));
  };

  const removePhoto = (index: number) => {
    setPhotoPreviews((prev) => { if (prev[index]) URL.revokeObjectURL(prev[index]); return prev.filter((_, i) => i !== index); });
    setPhotoFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const resetForm = () => {
    photoPreviewsRef.current.forEach((url) => URL.revokeObjectURL(url));
    photoPreviewsRef.current = [];
    setName(''); setEnglishName(''); setLocationName(''); setDetails(''); setDiscoveredBy('');
    setTranslations({});
    setBellyStatus('safe'); setCollarStatus('stray');
    setPhotoFiles([]); setPhotoPreviews([]); setKeptPhotoUrls([]); setCropQueue([]);
    setLat(''); setLng(''); setHasLocation(false);
  };

  /* ───────── แก้ไขข้อมูล (ได้ 1 ครั้ง) ───────── */

  useEffect(() => {
    if (lang === 'th' || !activeCat) return;
    let cancelled = false;
    void translateContent(activeCat, [lang]).then(value => {
      if (cancelled || value === activeCat.translations) return;
      setCats(previous => previous.map(cat => cat.id === activeCat.id ? {...cat, translations: value} : cat));
    }).catch(error => { if (!cancelled) showFlash(translationNotice(error, lang)); });
    return () => { cancelled = true; };
  }, [activeCat?.id, activeCat?.name, activeCat?.name_en, activeCat?.location, activeCat?.details, lang]);

  const getLocalizedCat = (cat: CatData, targetLang: CardLang = lang) => {
    const t = cat.translations || {};
    const localized = targetLang === 'th' ? undefined : t[targetLang as Exclude<CardLang, 'th'>];
    const english = targetLang !== 'th' && targetLang !== 'en' ? t.en : undefined;
    return {
      ...cat,
      name: getCatName(cat, targetLang).name,
      location: localized?.location?.trim() || english?.location?.trim() || cat.location,
      details: localized?.details?.trim() || english?.details?.trim() || cat.details,
      belly_text: localized?.belly_text?.trim() || english?.belly_text?.trim() || cat.belly_text,
    };
  };

  const canEdit = (cat: CatData) => !!myCats[cat.id] && (cat.edit_count ?? 0) < 1;

  const closeForm = () => {
    setShowForm(false);
    if (editingCat) { setEditingCat(null); resetForm(); }
  };

  const openEdit = (cat: CatData) => {
    resetForm();
    setEditingCat(cat);
    setName(cat.name);
    setEnglishName(cat.name_en || '');
    setLocationName(cat.location);
    setBellyStatus(cat.belly_status);
    setCollarStatus(cat.collar_status || 'stray');
    setDetails(cat.details || '');
    setTranslations(cat.translations || {});
    setDiscoveredBy(cat.discovered_by === 'ทาสแมวนิรนาม' ? '' : cat.discovered_by || '');
    setKeptPhotoUrls(cat.photo_urls ?? []);
    setLat(String(cat.lat));
    setLng(String(cat.lng));
    setHasLocation(true);
    setActiveId(null);
    setShowList(false);
    setShowForm(true);
  };

  const prepareTranslations = async () => {
    const unchanged = editingCat && name.trim() === editingCat.name.trim() && englishName.trim() === (editingCat.name_en || '').trim() && locationName.trim() === editingCat.location.trim() && details.trim() === (editingCat.details || '').trim();
    const existing = unchanged ? translations : {};
    try { return await translateContent({name: name.trim(), name_en: englishName.trim(), location: locationName.trim(), details: details.trim(), belly_status: bellyStatus, translations: existing}, ['en','zh','ja','ko']); }
    catch { return existing; }
  };

  const submitEdit = async () => {
    if (!editingCat || !supabase) return;
    const token = myCats[editingCat.id];
    if (!token || !name.trim() || !locationName.trim() || !hasLocation) return alert(tr(lang,"กรุณากรอกชื่อ สถานที่ และพิกัดให้ครบ"));
    if (!window.confirm(tr(lang,"แก้ไขได้แค่ครั้งเดียวนะ แน่ใจว่าข้อมูลถูกต้องแล้ว?"))) return;

    setSaving(true);
    let photoUrls = keptPhotoUrls;
    let uploadedUrls: string[] = [];
    if (photoFiles.length > 0) {
      try { uploadedUrls = await uploadCatPhotos(photoFiles); photoUrls = [...keptPhotoUrls, ...uploadedUrls]; }
      catch (err) { console.error(err); setSaving(false); return alert(tr(lang,"อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่อีกครั้ง")); }
    }

    const savedTranslations = await prepareTranslations();
    const cfg = getStatusConfig('th', bellyStatus);
    const patch = {
      name: name.trim(),
      name_en: englishName.trim() || null,
      location: locationName.trim(),
      lat: fuzzCoord(parseFloat(lat), collarStatus),
      lng: fuzzCoord(parseFloat(lng), collarStatus),
      belly_status: bellyStatus,
      collar_status: collarStatus,
      belly_text: `${cfg.emoji} ${cfg.label} — ${cfg.text}`,
      details: details.trim(),
      discovered_by: discoveredBy.trim() || 'ทาสแมวนิรนาม',
      photo_urls: photoUrls,
      translations: savedTranslations,
    };
    const { error } = await supabase.rpc('edit_cat_v2', {
      p_id: editingCat.id,
      p_token: token,
      p_name: patch.name,
      p_location: patch.location,
      p_lat: patch.lat,
      p_lng: patch.lng,
      p_belly_status: patch.belly_status,
      p_collar_status: patch.collar_status,
      p_belly_text: patch.belly_text,
      p_details: patch.details,
      p_discovered_by: patch.discovered_by,
      p_photo_urls: patch.photo_urls,
      p_translations: patch.translations,
      p_name_en: patch.name_en,
    });
    setSaving(false);
    if (error) {
      console.error(error);
      await deleteCatPhotos(uploadedUrls); // ไม่ให้รูปที่เพิ่งอัปโหลดค้างใน Storage
      return alert(tr(lang,"แก้ไขไม่สำเร็จ (อาจแก้ไปครบ 1 ครั้งแล้ว)"));
    }
    setCats((prev) => prev.map((c) => (c.id === editingCat.id ? { ...c, ...patch, edit_count: 1 } : c)));
    setShowForm(false);
    setEditingCat(null);
    resetForm();
  };

  const handleAddCat = async (e: FormEvent) => {
    e.preventDefault();
    if (saving || submitLock.current) return;
    if (editingCat) { submitLock.current=true; try { await submitEdit(); } finally { submitLock.current=false; setSaving(false); } return; }
    if (!name.trim() || !locationName.trim() || !hasLocation) return alert(tr(lang,"กรุณากรอกชื่อ สถานที่ และระบุพิกัดให้เรียบร้อย"));
    if (!isSupabaseConfigured || !supabase) return;

    const normalize=(v:string)=>v.normalize('NFKC').trim().toLocaleLowerCase().replace(/\s+/g,'');
    const duplicate=cats.find(c=>normalize(c.name)===normalize(name)&&normalize(c.location)===normalize(locationName)&&getDistanceKM(c.lat,c.lng,Number(lat),Number(lng))<0.2);
    if(duplicate&&!window.confirm(tr(lang,'อาจมีแมวตัวนี้อยู่แล้ว ต้องการเพิ่มอีกตัวจริงหรือไม่?','A similar cat is already nearby. Add another anyway?')))return;
    submitLock.current=true;
    setSaving(true);
    try {
    let photoUrls: string[] = [];
    if (photoFiles.length > 0) {
      try { photoUrls = await uploadCatPhotos(photoFiles); }
      catch (err) { console.error(err); alert(tr(lang,"อัปโหลดรูปไม่สำเร็จ กรุณาลองใหม่อีกครั้ง")); setSaving(false); return; }
    }

    const savedTranslations = await prepareTranslations();
    const cfg = getStatusConfig('th', bellyStatus);
    const saveLat = fuzzCoord(parseFloat(lat), collarStatus);
    const saveLng = fuzzCoord(parseFloat(lng), collarStatus);
    const ownerToken = makeToken();
    const { data, error } = await supabase.from('cats').insert([{
      name: name.trim(), location: locationName.trim(), lat: saveLat, lng: saveLng,
      name_en: englishName.trim() || null,
      belly_status: bellyStatus, collar_status: collarStatus, belly_text: `${cfg.emoji} ${cfg.label} — ${cfg.text}`,
      details: details.trim(), photo_urls: photoUrls, translations: savedTranslations,  discovered_by: discoveredBy.trim() || 'ทาสแมวนิรนาม', likes_count: 0,
      owner_token: ownerToken,
    }]).select(CAT_COLUMNS);

    if (!error && data) {
      const newCat = data[0] as unknown as CatData;
      if (featuresReady) Object.assign(newCat, { last_seen_at: new Date().toISOString(), seen_count: 0, vote_safe: 0, vote_caution: 0, vote_danger: 0 });
      setCats((prev) => [newCat, ...prev.filter(c=>c.id!==newCat.id)]);
      const next = { ...myCats, [newCat.id]: ownerToken };
      setMyCats(next);
      try { localStorage.setItem(OWNER_STORAGE_KEY, JSON.stringify(next)); } catch {}
      setShowForm(false); resetForm();
      showFlash(tr(lang,'เพิ่มแมวสำเร็จแล้ว!','Cat added successfully!'));
    } else { console.error('Save cat failed',error?.code); await deleteCatPhotos(photoUrls); alert(tr(lang,"บันทึกไม่สำเร็จ ลองใหม่อีกครั้งนะ")); }
    } catch(err) { console.error('Save cat interrupted',err); showFlash(tr(lang,'ตรวจรายการแมวก่อนลองบันทึกอีกครั้ง','Check the cat list before retrying.')); } finally { submitLock.current=false; setSaving(false); }
  };

  const flyToCat = (catLat: number, catLng: number) => {
    setShowList(false);
    mapRef.current?.flyTo([catLat, catLng], 18, { animate: true, duration: 1.5 });
  };

  // _currentLikes ไม่ได้ใช้แล้ว (ให้ฐานข้อมูลเป็นคนบวก/ลบเอง) แต่คงพารามิเตอร์ไว้ไม่ให้ที่เรียกต้องแก้
  const handleLike = async (e: ReactMouseEvent, catId: number, _currentLikes: number) => {
    e.stopPropagation();
    if (!supabase) return;
    const wasLiked = !!likedCats[catId];
    const delta = wasLiked ? -1 : 1;
    const updated = { ...likedCats, [catId]: !wasLiked };
    setLikedCats(updated);
    try { localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(updated)); } catch {}
    setCats((prev) => prev.map((c) => (c.id === catId ? { ...c, likes_count: Math.max(0, (c.likes_count || 0) + delta) } : c)));

    const { data, error } = await supabase.rpc('adjust_like', { p_id: catId, p_delta: delta });
    if (error) {
      console.error(error);
      const rolledBack = { ...updated, [catId]: wasLiked };
      setLikedCats(rolledBack);
      try { localStorage.setItem(LIKES_STORAGE_KEY, JSON.stringify(rolledBack)); } catch {}
      setCats((prev) => prev.map((c) => (c.id === catId ? { ...c, likes_count: Math.max(0, (c.likes_count || 0) - delta) } : c)));
    } else if (typeof data === 'number') {
      setCats((prev) => prev.map((c) => (c.id === catId ? { ...c, likes_count: data } : c))); // ใช้ค่าจริงจากฐานข้อมูล
    }
  };

  const openGoogleMaps = (catLat: number, catLng: number) => { window.open(`https://www.google.com/maps/search/?api=1&query=${catLat},${catLng}`, '_blank', 'noopener,noreferrer'); };

  const generatePokemonCard = (cat: CatData) => { setShareCat(cat); };

  /* ───────── ฟีเจอร์ชุมชน: ยังเจออยู่ / โหวต / สะสม / ลิงก์ / ค้นหา ───────── */

  const showFlash = (msg: string) => {
    setFlash(msg);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlash(null), 2500);
  };

  const persist = (key: string, value: unknown) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch {} };

  const handleSeen = async (cat: CatData) => {
    if (!supabase) return;
    const key = `seen:${cat.id}`;
    const last = seenAt[cat.id];
    if (pendingFeedback.current.has(key) || (last && Date.now()-last < SEEN_COOLDOWN_MS)) return;
    pendingFeedback.current.add(key);
    showFlash(tr(lang,"กำลังบันทึกการพบเจอ...","Saving your sighting…"));
    try {
      const { error } = await supabase.rpc('confirm_seen', {p_id:cat.id});
      if (error) throw error;
      const next = {...seenAt,[cat.id]:Date.now()};
      setSeenAt(next);persist(SEEN_STORAGE_KEY,next);
      setCats(previous=>previous.map(c=>c.id===cat.id?{...c,last_seen_at:new Date().toISOString(),seen_count:(c.seen_count??0)+1}:c));
      showFlash(X[lang].seenThanks);
    } catch { showFlash(tr(lang,"บันทึกการพบเจอไม่สำเร็จ ลองอีกครั้งนะ","Sighting was not saved. Please retry.")); }
    finally {pendingFeedback.current.delete(key);}
  };

  const handleVote = async (cat: CatData, status: BellyStatus) => {
    if (!supabase) return;
    const key = `vote:${cat.id}`;
    const prevVote = myVotes[cat.id];
    if (prevVote===status || pendingFeedback.current.has(key)) return;
    pendingFeedback.current.add(key);
    showFlash(tr(lang,"กำลังบันทึกระดับสวบ...","Saving your vote…"));
    try {
      const {data,error}=await supabase.rpc('vote_belly',{p_id:cat.id,p_status:status,p_prev:prevVote??null});
      if(error)throw error;
      const next={...myVotes,[cat.id]:status};setMyVotes(next);persist(VOTES_STORAGE_KEY,next);
      const row=(data as {vote_safe:number;vote_caution:number;vote_danger:number}[]|null)?.[0];
      setCats(previous=>previous.map(c=>c.id===cat.id?(row?{...c,...row}:applyVote(c,status,prevVote)):c));
      showFlash(X[lang].votedThanks);
    }catch {showFlash(tr(lang,"ยังบันทึกโหวตไม่สำเร็จ ลองอีกครั้งนะ","Vote was not saved. Please retry."));}
    finally {pendingFeedback.current.delete(key);}
  };

  const toggleCollected = (id: number) => {
    const next = { ...collected };
    if (next[id]) delete next[id]; else next[id] = true;
    setCollected(next);
    persist(COLLECTED_STORAGE_KEY, next);
  };

  const shareCatLink = async (cat: CatData) => {
    const url = `${window.location.origin}/cat/${cat.id}`;
    const title = getLocalizedCat(cat, lang).name;
    try {
      if (navigator.share && window.matchMedia('(pointer: coarse)').matches) { await navigator.share({ title, url }); return; }
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') return;
    }
    try { await navigator.clipboard.writeText(url); showFlash(X[lang].linkCopied); }
    catch { window.prompt(X[lang].shareLink, url); }
  };

  const collectedCount = useMemo(() => cats.filter((c) => collected[c.id]).length, [cats, collected]);

  const listCats = useMemo(() => {
    const q = listQuery.trim().toLowerCase();
    const source=areaIds===null?filteredCats:areaIds.flatMap(id=>filteredCats.filter(c=>c.id===id));
    if (!q) return source;
    return source.filter((c) => {
      const loc = getLocalizedCat(c, lang);
      return [c.name, c.name_en, c.location, loc.name, loc.location].some((v) => !!v && v.toLowerCase().includes(q));
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filteredCats, listQuery, lang, areaIds]);

  // เปิดจากลิงก์แชร์ (/?cat=ID): รอข้อมูลเต็ม + แผนที่พร้อม แล้วเปิด sheet ของตัวนั้น
  useEffect(() => {
    const id = deepLinkRef.current;
    if (id == null || !mapReady) return;
    const cat = cats.find((c) => c.id === id);
    if (!cat) return;
    deepLinkRef.current = null;
    userMovedRef.current = true;
    try { window.history.replaceState(null, '', window.location.pathname); } catch {}
    setActiveId(cat.id);
    mapRef.current?.setView([cat.lat, cat.lng], 17, { animate: false });
  }, [cats, mapReady]);

  const inputCls = 'w-full p-3 bg-[var(--color-bg)] border border-[var(--color-line)] rounded-xl text-[var(--color-text)] outline-none focus:border-[var(--color-brand)]';

  useEffect(() => {
    const saved = localStorage.getItem('bellydontbully_language') as CardLang | null;
    if (saved && UI[saved]) setLang(saved);
  }, []);

  useEffect(() => {
    localStorage.setItem('bellydontbully_language', lang);
    document.documentElement.lang = lang;
  }, [lang]);

  return (
    <main className="belly-app relative w-full h-[100dvh] overflow-hidden bg-[var(--color-bg)] text-[var(--color-text)]">

      {/* ────────────────────────────── Global tweaks ────────────────────────────── */}
      <style>{`
        html, body { overscroll-behavior: none; -webkit-tap-highlight-color: transparent; }
        /* กัน iOS ซูมหน้าจอเองตอนโฟกัสช่องกรอก (ต้อง 16px ขึ้นไป) */
        input, select, textarea { font-size: 16px !important; -webkit-user-select: text; user-select: text; }
        @media (pointer: coarse) { .leaflet-control-zoom { display: none !important; } }
        .leaflet-container { -webkit-touch-callout: none; }
        .leaflet-marker-icon { -webkit-user-select: none; user-select: none; }
      `}</style>

      {/* ────────────────────────────── Header UI ────────────────────────────── */}
      {!pickingLocation && (
        <div
          className="belly-app-header absolute inset-x-3 z-[3000] pointer-events-none flex flex-col gap-1.5"
          style={{ top: 'max(0.5rem, env(safe-area-inset-top))' }}
        >
          <div className="belly-topbar pointer-events-auto">
            <div className="flex items-center gap-2 min-w-0">
              <Mascot size={48} mood="deadpan"/>
              <div className="min-w-0"><h1 className="belly-wordmark">bellydontbully</h1><p className="belly-tagline">same cats. stranger humans.</p></div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0"><button type="button" className="belly-more-button" aria-label={lang==='th'?'เมนูเพิ่มเติม':'More'} aria-expanded={showMore} onClick={()=>setShowMore(v=>!v)}>···</button>
              <label className="relative flex items-center gap-1 px-1.5 py-1.5 text-[var(--color-muted-readable)] hover:text-[var(--color-text)] transition-colors cursor-pointer">
                <AppIcon name="language" size={17}/>
                <span className="text-[10px] font-semibold tracking-wider leading-none">{lang.toUpperCase()}</span>
                <select value={lang} onChange={(e) => setLang(e.target.value as CardLang)} aria-label="Language" className="absolute inset-0 w-full h-full opacity-0 cursor-pointer">
                  {LANGUAGE_OPTIONS.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                </select>
              </label>
              <button
                onClick={() => { setActiveId(null); setAreaIds(null); setListQuery(''); setShowMore(false); setShowList(true); }}
                aria-label={ui.viewAll} className="belly-list-button"
              >
                <AppIcon name="list" size={16}/> <span>{loadingCats ? '…' : cats.length}</span> <span className="belly-desktop-label">{ui.viewAll}</span>
              </button>
            </div>
          </div>

          {/* ตัวกรอง: เลื่อนแนวนอนได้ ไม่มีแถบ scroll */}
          <div className="belly-filterbar pointer-events-auto">
            {[
              { id: 'all' as FilterType, label: ui.all },
              { id: 'safe' as FilterType, label: ui.safe },
              { id: 'caution' as FilterType, label: ui.caution },
              { id: 'danger' as FilterType, label: ui.danger },
              { id: 'stray' as FilterType, label: ui.stray },
              { id: 'collared' as FilterType, label: ui.collared },
              { id: 'collected' as FilterType, label: `${X[lang].collectedTab} ${collectedCount}` },
            ].map((tab) => (
              <button
                key={tab.id}
                aria-pressed={selectedFilter === tab.id}
                onClick={() => setSelectedFilter(tab.id)}
                className={`px-2.5 py-1 rounded-full text-[10px] font-bold shrink-0 whitespace-nowrap border transition-colors cursor-pointer ${selectedFilter === tab.id ? 'bg-[var(--color-brand)] text-[var(--color-text)] border-[var(--color-brand)]' : 'bg-[var(--color-surface)] backdrop-blur-md text-[var(--color-muted-readable)] border-[var(--color-line)]'}`}
              >
                {(tab.id === 'safe' || tab.id === 'caution' || tab.id === 'danger') && <span aria-hidden="true" className={`belly-filter-dot is-${tab.id}`}/>}
                {tab.id === 'collected' && <Mascot mood="pocket" size={30}/>}
                <span>{tab.label}</span>
              </button>
            ))}
          </div>

          {(isScanning || scannedResultCount !== null) && (
            <div className="self-center animate-fade-in bg-[var(--color-surface)] backdrop-blur-md border border-[#52B788]/40 text-[#18794E] rounded-full px-3.5 py-1.5 text-xs font-bold shadow-lg">
              {isScanning ? ui.scanning : `${ui.found} ${scannedResultCount} ${ui.catsFound}`}
            </div>
          )}
        </div>
      )}

      {/* ────────────────────────────── Map UI ────────────────────────────── */}
      <div className="w-full h-full z-0 relative">
        {isScanning && (
          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[2000] pointer-events-none">
            <div className="w-[260px] h-[260px] border-2 border-[#52B788] rounded-full animate-ping opacity-50 bg-[#52B788]/15" />
          </div>
        )}
        <MapView
          center={mapCenter}
          pins={mapPins}
          picking={pickingLocation}
          lang={lang}
          controlsVisible={!activeCat&&!showList&&!showForm&&!pickingLocation&&!shareCat&&!lightbox&&!showMore}
          onExplore={(ids)=>{setAreaIds(ids);setListQuery('');setShowList(true);}}
          onReady={handleMapReady}
          onMarkerClick={handleMarkerClick}
          onMapClick={closeSheet}
          onUserMove={handleUserMove}
        />
      </div>

      {/* Keep the install prompt listener and service worker active before the menu opens. */}
      <div className="belly-help-panel" style={{display:!activeCat&&!showList&&!showForm&&!pickingLocation&&(showMore||loadError||loadingCats)?undefined:'none'}}>
        {(!activeCat&&!showList&&!showForm&&!pickingLocation&&(showMore||loadError||loadingCats))&&<MapGuide lang={lang} loading={loadingCats} error={loadError} onRetry={()=>setLoadVersion(n=>n+1)}/>}
        <InstallApp lang={lang} visible={showMore&&!activeCat&&!showList&&!showForm&&!pickingLocation}/>
        {showMore&&<button type="button" onClick={()=>setShowMore(false)}>{ui.close}</button>}
      </div>

      {/* ────────────────────────────── Cat Bottom Sheet ────────────────────────────── */}
      {activeCat && !pickingLocation && !showForm && !showList && (() => {
        const cfg = getStatusConfig(lang, activeCat.belly_status);
        const isLiked = !!likedCats[activeCat.id];
        return (
          <div className="belly-cat-sheet fixed inset-x-0 bottom-0 z-[9000] animate-sheet-in px-3" style={{ paddingBottom: 'max(0.75rem, env(safe-area-inset-bottom))' }}>
            <div className="bg-[var(--color-surface)] backdrop-blur-md border border-[var(--color-line)] rounded-3xl p-3 shadow-2xl">
              <div className="flex gap-3">
                <div className="relative w-24 h-24 rounded-2xl overflow-hidden shrink-0 border border-[var(--color-line)]">
                  <PhotoCarousel
                    photos={activeCat.photo_urls ?? []}
                    alt={getLocalizedCat(activeCat, lang).name}
                    onOpen={(i) => setLightbox({ photos: activeCat.photo_urls ?? [], index: i })}
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-black text-[15px] truncate">{getLocalizedCat(activeCat, lang).name}</h3>
                    <button onClick={closeSheet} aria-label={ui.close} className="w-11 h-11 -mt-1 -mr-1 rounded-full bg-[var(--color-subtle)] text-[var(--color-muted-readable)] text-xs cursor-pointer shrink-0">✕</button>
                  </div>
                  {catNameNote(activeCat, lang) && <p className="belly-name-note">{catNameNote(activeCat, lang)}</p>}
                  <div className="flex items-center gap-1.5 mt-1.5">
                    <CollarBadge collar={activeCat.collar_status} lang={lang} />
                    <span className="text-[10px] font-black px-2 py-0.5 rounded-md border whitespace-nowrap" style={{ color: 'var(--color-text)', background: cfg.bg, borderColor: cfg.ring }}>
                      <span className="belly-status-dot" style={{background:cfg.ring}}/> {cfg.label.split(' ')[0]}
                    </span>
                  </div>
                </div>
              </div>

              <p className="mt-2 text-[12px] font-semibold" style={{ color: 'var(--color-text)' }}>{cfg.text}</p>
              {getLocalizedCat(activeCat, lang).details && <p className="mt-1 text-[11px] text-[var(--color-muted-readable)] break-words belly-cat-advice"><strong>{tr(lang,"คำแนะนำก่อนจก","Before you rub")}: </strong>{getLocalizedCat(activeCat, lang).details}</p>}
                  <p className="belly-location"><AppIcon name="pin" size={14}/>{getLocalizedCat(activeCat, lang).location}</p>
              <p className="mt-1 text-[10px] text-[var(--color-muted-readable)] truncate">
                {ui.discoveredBy} <span className="text-[var(--color-text)] font-semibold">{activeCat.discovered_by || ui.anonymous}</span>
              </p>

              <CatFeedback
                cat={activeCat}
                lang={lang}
                featuresReady={featuresReady}
                myVote={myVotes[activeCat.id]}
                seenRecently={!!seenAt[activeCat.id] && Date.now() - seenAt[activeCat.id] < SEEN_COOLDOWN_MS}
                collected={!!collected[activeCat.id]}
                onSeen={() => handleSeen(activeCat)}
                onVote={(st) => handleVote(activeCat, st)}
                onToggleCollect={() => toggleCollected(activeCat.id)}
              />

              <div className="belly-cat-actions flex gap-2 mt-3">
                <button
                  aria-label={`${tr(lang,"ถูกใจ","Like")} ${activeCat.likes_count || 0}`}
                  onClick={(e) => handleLike(e, activeCat.id, activeCat.likes_count || 0)}
                  className={`h-11 px-3 rounded-xl text-xs font-black cursor-pointer whitespace-nowrap ${isLiked ? 'bg-[#FBE4E4] text-[#8C3030]' : 'bg-[var(--color-subtle)] text-[#B42350]'}`}
                >
                  <AppIcon name="heart" size={18}/> {activeCat.likes_count || 0}
                </button>
                <button onClick={() => openGoogleMaps(activeCat.lat, activeCat.lng)} className="flex-1 h-11 bg-[var(--color-subtle)] text-[#18794E] rounded-xl text-xs font-black cursor-pointer whitespace-nowrap" ><AppIcon name="locate" size={18}/><span>{ui.navigate}</span></button>
                <button onClick={() => generatePokemonCard(activeCat)} className="flex-1 h-11 bg-[var(--color-brand)] text-[var(--color-text)] rounded-xl text-xs font-black cursor-pointer whitespace-nowrap" ><Mascot mood="share" size={30}/><span>{ui.card}</span></button>
                <button onClick={() => shareCatLink(activeCat)} aria-label={X[lang].shareLink} title={X[lang].shareLink} className="h-11 w-11 bg-[var(--color-subtle)] text-[var(--color-text)] rounded-xl text-sm cursor-pointer shrink-0"><AppIcon name="link" size={18}/></button>
                {canEdit(activeCat) && (
                  <button onClick={() => openEdit(activeCat)} aria-label={ui.edit} className="h-11 w-11 bg-[var(--color-subtle)] text-[var(--color-text)] rounded-xl text-sm cursor-pointer shrink-0"><AppIcon name="edit" size={18}/></button>
                )}
              </div>
            </div>
          </div>
        );
      })()}

      {/* ────────────────────────────── Bottom Action Bar ────────────────────────────── */}
      {!pickingLocation && !showForm && !showList && !activeCat && !showMore && (
        <div
          className="belly-bottom-dock fixed inset-x-0 z-[8000] pointer-events-none flex items-center justify-center px-4"
          style={{ bottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
        >
          <button
            onClick={handleRadarScan}
            disabled={isScanning}
            aria-label={ui.scan}
            title={ui.scan}
            className="pointer-events-auto absolute left-4 w-[48px] h-[48px] rounded-full bg-[var(--color-surface)] backdrop-blur-md border border-[var(--color-line)] shadow-xl flex items-center justify-center text-xl cursor-pointer active:scale-95 disabled:opacity-60 transition-colors"
          >
            <Mascot mood="explore" size={43}/>
          </button>

          <button
            onClick={() => setShowForm(true)}
            className="pointer-events-auto bg-[var(--color-brand)] active:scale-95 text-[var(--color-text)] font-black px-6 py-3 rounded-full shadow-[0_8px_24px_rgba(255,159,67,0.4)] transition-all flex items-center gap-2 text-sm tracking-wide border-[3px] border-[var(--color-surface)] cursor-pointer"
          >
            <Mascot mood="sweet" size={40}/>
            <span>{tr(lang,"เจอแมวมาเหรอ?","FOUND A CAT?")}</span>
            <AppIcon name="plus" size={18}/>
          </button>
        </div>
      )}

      {/* ────────────────────────────── List Overlay ────────────────────────────── */}
      {showList && (
        <div className={`belly-list-overlay ${selectedFilter==='collected'?'belly-pocket-list':''} fixed inset-0 bg-[var(--color-surface)] backdrop-blur-md z-[99999] flex flex-col animate-fade-in`}>
          <div className="flex items-center justify-between px-5 pb-3 border-b border-[var(--color-line)] bg-[var(--color-surface)]" style={{ paddingTop: 'max(1rem, env(safe-area-inset-top))' }}>
            <div>
              <h2 className="text-[var(--color-text)] font-black text-lg flex items-center gap-2"><Mascot mood="pocket" size={44}/><span>{areaIds!==null?tr(lang,'แมวบริเวณนี้','Cats in this area'):selectedFilter==='collected'?X[lang].collectedTab:ui.all}</span></h2>
              <p className="text-[var(--color-muted-readable)] text-[11px] mt-0.5">{listCats.length} {tr(lang,"เหมียว","cats")}</p>
            </div>
            <button onClick={() => {setShowList(false);setAreaIds(null);}} aria-label={ui.close} className="w-10 h-10 rounded-full bg-[var(--color-subtle)] text-[var(--color-muted-readable)] font-bold flex items-center justify-center cursor-pointer">✕</button>
          </div>

          <div className="px-4 pt-3 pb-1">{areaIds!==null&&<div className="belly-area-list-actions"><span>{listCats.length} {tr(lang,'เหมียว','cats')}</span><button type="button" disabled={!listCats.length} onClick={()=>{const c=listCats[Math.floor(Math.random()*listCats.length)];if(c){setShowList(false);handleMarkerClick(c)}}}>{tr(lang,'สุ่มเจอแมว','Random cat')}</button><button type="button" onClick={()=>setAreaIds(null)}>{ui.all}</button></div>}
            <input
              type="search"
              value={listQuery}
              onChange={(e) => setListQuery(e.target.value)}
              placeholder={` ${X[lang].searchPlaceholder}`}
              className="w-full p-3 bg-[var(--color-surface)] border border-[var(--color-line)] rounded-xl text-[var(--color-text)] outline-none focus:border-[var(--color-brand)]"
            />
            {lang !== 'th' && <p className="text-[10px] text-[var(--color-muted-readable)] mt-2">{tr(lang,'แสดงข้อความต้นฉบับเมื่อไม่มีคำแปล')}</p>}
          </div>

          <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-4 space-y-3" style={{ paddingBottom: 'max(2.5rem, env(safe-area-inset-bottom))' }}>
            {listCats.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-40 text-[var(--color-muted-readable)]">
                <Mascot mood={loadingCats?'explore':'sleep'} size={110}/>
                <p className="font-semibold text-sm">{loadingCats ? ui.loading : loadError ? tr(lang,"โหลดข้อมูลไม่สำเร็จ","Could not load cats") : ui.empty}</p>{loadError&&<button type="button" className="belly-retry" onClick={()=>setLoadVersion(n=>n+1)}>{tr(lang,"ลองใหม่","Retry")}</button>}
              </div>
            ) : (
              listCats.map((cat) => {
                const cfg = getStatusConfig(lang, cat.belly_status);
                const isLiked = !!likedCats[cat.id];
                const photos = cat.photo_urls ?? [];
                return (
                  <div key={cat.id} className="bg-[var(--color-surface)] border border-[var(--color-line)] rounded-2xl p-3 flex gap-3 items-center">
                    <div
                      onClick={() => photos.length > 0 && setLightbox({ photos, index: 0 })}
                      className={`relative w-20 h-20 rounded-xl overflow-hidden shrink-0 border border-[var(--color-line)] bg-[var(--color-bg)] ${photos.length > 0 ? 'cursor-zoom-in' : ''}`}
                    >
                      {photos[0] ? (
                        <img src={photos[0]} alt={getLocalizedCat(cat, lang).name} className="w-full h-full object-cover" loading="lazy" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center"><Mascot size={70}/></div>
                      )}
                      {photos.length > 1 && (
                        <span className="absolute bottom-1 right-1 bg-[#0B0B0D]/75 text-white text-[9px] font-bold px-1.5 py-0.5 rounded-full">+{photos.length - 1}</span>
                      )}
                    </div>

                    <div className="flex-1 min-w-0">
                      <button type="button" onClick={() => {flyToCat(cat.lat,cat.lng);setActiveId(cat.id);}} className="belly-list-cat-name text-left w-full">
                        <div className="belly-list-name-row">
                          <h3 className="font-black text-[15px] min-w-0">{getLocalizedCat(cat, lang).name}</h3>
                          <CollarBadge collar={cat.collar_status} lang={lang} />
                        </div>
                        {catNameNote(cat, lang) && <p className="belly-name-note">{catNameNote(cat, lang)}</p>}
                        <p className="belly-list-location text-[var(--color-muted-readable)] text-[11px] mt-0.5"> {getLocalizedCat(cat, lang).location}</p>
                      </button>

                      <div className="belly-list-actions flex items-center justify-between gap-2 mt-2.5">
                        <span
                          className="text-[10px] font-black px-2 py-1 rounded-lg border whitespace-nowrap"
                          style={{ color: 'var(--color-text)', backgroundColor: cfg.bg, borderColor: cfg.ring }}
                        >
                          <span className="belly-status-dot" style={{background:cfg.ring}}/> {cfg.label.split(' ')[0]}
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button onClick={() => openGoogleMaps(cat.lat, cat.lng)} aria-label={ui.navigate} className="w-9 h-9 rounded-lg bg-[var(--color-subtle)] text-sm flex items-center justify-center cursor-pointer"><AppIcon name="locate" size={18}/></button>
                          <button onClick={() => generatePokemonCard(cat)} aria-label={ui.card} className="w-9 h-9 rounded-lg bg-[var(--color-brand)]/15 text-sm flex items-center justify-center cursor-pointer"><Mascot mood="share" size={30}/></button>
                          {canEdit(cat) && (
                            <button onClick={() => openEdit(cat)} aria-label={ui.edit} className="w-9 h-9 rounded-lg bg-[var(--color-subtle)] text-sm flex items-center justify-center cursor-pointer"><AppIcon name="edit" size={18}/></button>
                          )}
                          <button
                            aria-label={`${tr(lang,"ถูกใจ","Like")} ${cat.likes_count || 0}`}
                            onClick={(e) => handleLike(e, cat.id, cat.likes_count || 0)}
                            className={`h-9 px-2.5 rounded-lg text-[11px] font-black flex items-center gap-1 cursor-pointer ${isLiked ? 'bg-[#FBE4E4] text-[#8C3030]' : 'bg-[var(--color-subtle)] text-[#B42350]'}`}
                          >
                            <AppIcon name="heart" size={16}/> {cat.likes_count || 0}
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {shareCat && <ShareStudio cat={shareCat} lang={lang} onClose={() => setShareCat(null)} />}

      {/* ────────────────────────────── Pick Location Map Overlay & Search ────────────────────────────── */}
      {pickingLocation && (
        <div className="fixed inset-0 z-[8000] pointer-events-none flex flex-col">
          <div className="relative bg-[var(--color-surface)] backdrop-blur-md px-4 pb-3 flex flex-col gap-2.5 pointer-events-auto border-b border-[var(--color-line)] shadow-xl" style={{ paddingTop: 'max(0.75rem, env(safe-area-inset-top))' }}>
            <div className="flex justify-between items-center w-full">
              <button onClick={() => { setPickingLocation(false); setShowForm(true); }} className="text-[var(--color-text)] font-bold text-sm cursor-pointer py-1" >✕ {ui.cancel}</button>
              <span className="text-[var(--color-accent-text)] font-bold text-sm" >{ui.moveSearch}</span>
              <div className="w-12"></div>
            </div>

            <form onSubmit={handleSearchLocation} className="relative w-full">
              <input
                type="text"
                placeholder={ui.locationPlaceholder}
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full p-3 pl-10 pr-20 bg-[var(--color-surface)] border border-[var(--color-line)] rounded-xl text-[var(--color-text)] outline-none focus:border-[var(--color-brand)]"
              />
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-lg"></span>
              <button type="submit" className="absolute right-2 top-1/2 -translate-y-1/2 bg-[var(--color-subtle)] text-xs font-bold px-3 py-2 rounded-lg text-[var(--color-text)] cursor-pointer">
                {isSearchingLoc ? '' : ui.search}
              </button>
            </form>

            {searchResults.length > 0 && (
              <div className="absolute top-[100%] left-4 right-4 bg-[var(--color-surface)] border border-[var(--color-line)] rounded-xl mt-2 overflow-hidden shadow-2xl max-h-60 overflow-y-auto z-[9000]">
                {searchResults.map((res, idx) => (
                  <div
                    key={idx}
                    onClick={() => jumpToLocation(res.lat, res.lon, res.display_name)}
                    className="p-3 border-b border-[var(--color-line)] last:border-0 active:bg-[var(--color-subtle)] cursor-pointer text-sm"
                  >
                    <p className="font-bold text-[var(--color-text)] truncate">{res.display_name.split(',')[0]}</p>
                    <p className="text-xs text-[var(--color-muted-readable)] truncate mt-0.5">{res.display_name}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 pointer-events-none">
            <div className="w-8 h-8 rounded-full border-[3px] border-[var(--color-brand)] bg-[var(--color-brand)]/30 shadow-[0_0_25px_rgba(255,159,67,0.8)] animate-pulse" />
          </div>

          <div className="absolute left-1/2 -translate-x-1/2 pointer-events-auto" style={{ bottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
            <button onClick={confirmPickedLocation} className="bg-[#52B788] text-[var(--color-text)] font-black px-8 py-4 rounded-full shadow-[0_8px_24px_rgba(52,211,153,0.45)] border-[3px] border-[var(--color-surface)] flex items-center gap-2 cursor-pointer whitespace-nowrap">
              <span className="text-lg">✓</span> {ui.confirmLocation}
            </button>
          </div>
        </div>
      )}

      {/* ────────────────────────────── Add / Edit Form ────────────────────────────── */}
      {showForm && (
        <div className="belly-form-overlay fixed inset-0 bg-black/50 backdrop-blur-sm z-[99999] flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in">
          <div className="bg-[var(--color-surface)] border-t sm:border border-[var(--color-line)] w-full max-w-md rounded-t-[28px] sm:rounded-[28px] px-5 pt-5 shadow-2xl relative max-h-[92dvh] overflow-y-auto overscroll-contain animate-sheet-in" style={{ paddingBottom: 'max(1.5rem, env(safe-area-inset-bottom))' }}>
            <div className="flex items-center justify-between mb-4 border-b border-[var(--color-line)] pb-3">
              <h2 className="text-[var(--color-text)] font-black text-lg flex items-center gap-2">
                <Mascot mood="pin" size={44}/><span>{editingCat ? ui.editCat : ui.addCat}</span>
              </h2>
              <button onClick={closeForm} aria-label={ui.close} className="w-9 h-9 rounded-full bg-[var(--color-subtle)] text-[var(--color-muted-readable)] font-bold flex items-center justify-center cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleAddCat} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[var(--color-muted-readable)] mb-2" >{ui.photoLabel}</label>
                <div className="flex gap-3 overflow-x-auto pb-2">
                  {keptPhotoUrls.map((src, i) => (
                    <div key={src} className="relative min-w-[80px] h-[80px] rounded-2xl overflow-hidden border border-[var(--color-line)]">
                      <img src={src} className="w-full h-full object-cover" alt="" />
                      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); setKeptPhotoUrls((p) => p.filter((_, idx) => idx !== i)); }} className="absolute top-1 right-1 bg-[#0B0B0D]/80 text-[#F5F5F2] w-6 h-6 rounded-full text-[10px] flex items-center justify-center cursor-pointer">✕</button>
                    </div>
                  ))}
                  {photoPreviews.map((src, i) => (
                    <div key={src} className="relative min-w-[80px] h-[80px] rounded-2xl overflow-hidden border border-[var(--color-line)]">
                      <img src={src} className="w-full h-full object-cover" alt="" />
                      <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); removePhoto(i); }} className="absolute top-1 right-1 bg-[#0B0B0D]/80 text-[#F5F5F2] w-6 h-6 rounded-full text-[10px] flex items-center justify-center cursor-pointer">✕</button>
                    </div>
                  ))}
                  {keptPhotoUrls.length + photoFiles.length < MAX_PHOTOS && (
                    <button type="button" onClick={(e) => { e.preventDefault(); e.stopPropagation(); fileInputRef.current?.click(); }} className="min-w-[80px] h-[80px] rounded-2xl border-2 border-dashed border-[var(--color-line)] flex flex-col items-center justify-center text-[var(--color-accent-text)] cursor-pointer"><span className="text-xl">+</span></button>
                  )}
                </div>
                <input ref={fileInputRef} type="file" accept="image/*" multiple onChange={handlePhotoSelect} className="hidden" />
              </div>

              <div className="belly-required-name">
                <div>
                  <label className="block text-[11px] font-bold text-[var(--color-muted-readable)] mb-1.5" htmlFor="cat-name">{ui.name}</label>
                  <input id="cat-name" type="text" required value={name} onChange={(e) => setName(e.target.value)} placeholder={ui.namePlaceholder} className={inputCls} />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[var(--color-muted-readable)] mb-1.5" htmlFor="cat-location">{ui.location}</label>
                <input id="cat-location" type="text" required value={locationName} onChange={(e) => setLocationName(e.target.value)} placeholder={ui.locationPlaceholder} className={inputCls} />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[var(--color-muted-readable)] mb-1.5">{ui.coordinates} {hasLocation && <span className="text-[#18794E] ml-1">✓ {ui.locationSet}</span>}</label>
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" onClick={handleUseMyLocation} disabled={locating} className="bg-[var(--color-subtle)] text-[var(--color-text)] font-semibold py-3 rounded-xl text-xs border border-[var(--color-line)] cursor-pointer">{locating ? ' ...' : ui.currentLocation}</button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowForm(false);
                      setPickingLocation(true);
                      if (hasLocation) mapRef.current?.setView([parseFloat(lat), parseFloat(lng)], 17);
                    }}
                    className="bg-[var(--color-subtle)] text-[var(--color-accent-text)] font-semibold py-3 rounded-xl text-xs border border-[var(--color-line)] cursor-pointer"
                   >{ui.searchPin}</button>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[var(--color-muted-readable)] mb-1.5" >{ui.collarStatus}</label>
                <div className="grid grid-cols-2 gap-3">
                  <button type="button" onClick={() => setCollarStatus('stray')} className={`py-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${collarStatus === 'stray' ? 'bg-[var(--color-brand)] text-[var(--color-text)] border-[var(--color-brand)]' : 'bg-[var(--color-bg)] text-[var(--color-muted-readable)] border-[var(--color-line)]'}`} >{ui.strayCat}</button>
                  <button type="button" onClick={() => setCollarStatus('collared')} className={`py-3 rounded-xl text-xs font-bold border transition-colors cursor-pointer ${collarStatus === 'collared' ? 'bg-[var(--color-brand)] text-[var(--color-text)] border-[var(--color-brand)]' : 'bg-[var(--color-bg)] text-[var(--color-muted-readable)] border-[var(--color-line)]'}`} >{ui.homeCat}</button>
                </div>
                {FUZZ_COLLARED_COORDS && collarStatus === 'collared' && (
                  <p className="mt-1.5 text-[10px] text-[var(--color-muted-readable)]"> {X[lang].fuzzNote}</p>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[var(--color-muted-readable)] mb-1.5" >{ui.bellyLevel}</label>
                <select value={bellyStatus} onChange={(e) => setBellyStatus(e.target.value as BellyStatus)} className={`${inputCls} font-semibold`}>
                  {(['safe','caution','danger'] as BellyStatus[]).map(status=>{const config=getStatusConfig(lang,status);return <option key={status} value={status}>{config.label} — {config.text}</option>})}
                </select>
              </div>

              <details className="belly-form-extras"><summary>{tr(lang,"รายละเอียดเพิ่มเติม (ไม่บังคับ)","Optional details")}</summary><div className="space-y-4 pt-3">                <div>
                  <label className="block text-[11px] font-bold text-[var(--color-muted-readable)] mb-1.5">{tr(lang,'ชื่อภาษาอังกฤษ')}</label>
                  <input type="text" value={englishName} onChange={(e) => setEnglishName(e.target.value)} placeholder="e.g. Mali" className={inputCls} />
                </div>
              <div>
                <label className="block text-[11px] font-bold text-[var(--color-muted-readable)] mb-1.5" >{ui.discoverer} <span className="font-normal ">{ui.optional}</span></label>
                <input type="text" value={discoveredBy} onChange={(e) => setDiscoveredBy(e.target.value)} placeholder={ui.nameInstagram} className={inputCls} />
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[var(--color-muted-readable)] mb-1.5" >{ui.details}</label>
                <textarea rows={2} value={details} onChange={(e) => setDetails(e.target.value)} placeholder={ui.detailsPlaceholder} className={inputCls} />
              </div>

              <p className="text-xs text-[var(--color-muted-readable)]">{tr(lang,'แสดงข้อความต้นฉบับเมื่อไม่มีคำแปล','Original text is shown when no translation is available.')}</p>

              </div></details>
              <button type="submit" disabled={saving} className="w-full bg-[var(--color-brand)] disabled:opacity-60 disabled:cursor-not-allowed text-[var(--color-text)] font-black py-4 rounded-xl text-sm tracking-wide mt-2 cursor-pointer shadow-lg">
                {saving ? '…' : editingCat ? ui.saveEdit : ui.saveCat}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ────────────────────────────── Photo Cropper ────────────────────────────── */}
      {cropQueue.length > 0 && (
        <PhotoCropper
          lang={lang}
          key={`${cropQueue[0].name}-${cropQueue[0].size}-${cropQueue[0].lastModified}`}
          file={cropQueue[0]}
          remaining={cropQueue.length - 1}
          onCancel={() => setCropQueue((q) => q.slice(1))}
          onDone={handleCropped}
        />
      )}

      {flash && (
        <div
          role="status"
          className="fixed left-1/2 z-[9999999] animate-toast-in bg-[var(--color-surface)] border border-[var(--color-line)] text-[var(--color-text)] text-xs font-bold px-4 py-2.5 rounded-full shadow-xl pointer-events-none"
          style={{ bottom: 'max(5.5rem, env(safe-area-inset-bottom))' }}
        >{flash}</div>
      )}

      {/* ────────────────────────────── Photo Lightbox ────────────────────────────── */}
      {lightbox && <PhotoLightbox photos={lightbox.photos} startIndex={lightbox.index} onClose={() => setLightbox(null)} />}
    </main>
  );
}
