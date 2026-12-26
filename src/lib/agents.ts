import {
  Armchair, BookOpen, Building2, Cake, CloudMoon, Crown, Drum, Flame, Gamepad2, GraduationCap, HandHeart,
  Headphones, Heart, HeartCrack, ImageUp, LayoutPanelLeft, Leaf, Megaphone, MicVocal, PartyPopper, Plane, Printer,
  Shirt, Skull, Smile, Soup, Sparkles, Trees, type LucideIcon,
} from 'lucide-react'
import type { Kind } from './types'

export interface Agent {
  id: string
  kind: Kind
  name: string
  makes: string
  focus: string
  icon: LucideIcon
  /** Phrases the demo engine adds when it refines a prompt. */
  adds: string[]
  /** Song agents only. */
  bpm?: number
  minor?: boolean
}

const image = (id: string, name: string, icon: LucideIcon, makes: string, focus: string, adds: string[]): Agent =>
  ({ id, kind: 'image', name, icon, makes, focus, adds })
const song = (id: string, name: string, icon: LucideIcon, bpm: number, minor: boolean, makes: string, focus: string, adds: string[]): Agent =>
  ({ id, kind: 'music', name, icon, bpm, minor, makes, focus, adds })

export const AGENTS: Agent[] = [
  image('marketing', 'Marketing', Megaphone, 'Ad creatives, banners and campaign visuals', 'Brand colors, product highlight, space for headlines, platform sizes',
    ['product as the clear hero', 'empty space on the left for a headline', 'brand colors carried through the background', 'crisp studio lighting']),
  image('gaming', 'Gaming', Gamepad2, 'Characters, environments, weapons, items and key art', 'Original design, consistent art style and characters',
    ['original design with a strong silhouette', 'painterly key-art style', 'dramatic rim light', 'layered foreground and distant depth']),
  image('education', 'Education', GraduationCap, 'Diagrams, charts and pictures that explain concepts', 'Accuracy, clarity, simplicity suited to the student’s age',
    ['clean flat illustration', 'one idea per area with room for labels', 'high contrast on a plain background', 'accurate proportions']),
  image('architecture', 'Architecture and Interiors', Armchair, 'Building renders and room design concepts', 'Realistic scale, materials, lighting and perspective',
    ['true-to-life scale', 'natural oak, stone and linen materials', 'soft daylight from one side', 'straight verticals, eye-level view']),
  image('storytelling', 'Storytelling', BookOpen, 'Storyboards, comic panels and story scenes', 'Character continuity, emotion, camera angle, scene flow',
    ['same character design throughout', 'low camera angle for tension', 'clear emotion in face and pose', 'cinematic framing']),
  image('food', 'Food', Soup, 'Menu photos, recipe images and restaurant ads', 'Fresh-looking lighting, texture, true match with the real dish',
    ['close-up menu photo', 'soft side light with light steam', 'visible texture, true to the real dish', 'plain dark table']),
  image('wedding', 'Wedding and Event', HandHeart, 'Wedding cards, save-the-dates, invitations and decor concepts', 'Theme, colors, tradition, space for text',
    ['marigold and ivory palette', 'fine traditional border', 'open center for names and date', 'soft gold accents']),
  image('travel', 'Travel', Plane, 'Destination posters and tour package creatives', 'Accurate identity of the place, mood, composition',
    ['wide view with the landmark clearly recognizable', 'golden hour light', 'small figures for scale', 'open sky for a title']),
  image('logo', 'Logo and Branding', Crown, 'Logo concepts, mascots and brand visuals', 'Original, simple designs that stay clear at small sizes',
    ['single simple mark', 'two flat colors', 'clear at 16 pixels', 'centered on a white background']),
  image('restoration', 'Photo Restoration', ImageUp, 'Repaired and colorized old or damaged photos', 'Fixing damage without changing the face or original details',
    ['remove scratches and stains only', 'keep the face exactly as it is', 'natural period colors', 'keep the original film grain']),
  image('print', 'Print Design', Printer, 'T-shirt, mug, sticker, flyer and brochure designs', 'High resolution, clean edges, print size and margins',
    ['clean vector-like edges', 'safe margin on every side', 'limited to four ink colors', '300 dpi print detail']),
  image('kids', 'Kids Content', Smile, 'Storybook pictures, coloring pages and learning cards', 'Safe, friendly, colorful and simple design',
    ['friendly rounded shapes', 'bright, cheerful colors', 'simple background', 'gentle storybook style']),
  image('social', 'Social Media', Sparkles, 'Post and story images for Instagram and Facebook', 'Eye-catching design, correct sizes, brand consistency',
    ['bold focal point that reads on a phone', 'strong color contrast', 'safe area kept clear for captions', 'consistent brand palette']),
  image('uiux', 'UI/UX Mock-up', LayoutPanelLeft, 'App and website screen mockups', 'Simple layout, user-friendly navigation, consistency',
    ['clean grid with generous spacing', 'one main action per screen', 'clear bottom navigation', 'consistent rounded components']),
  image('textile', 'Textile and Fashion', Shirt, 'Fabric prints, saree designs, lookbooks and outfit variations', 'Fabric texture, pattern repeat, fit, model’s identity unchanged',
    ['seamless pattern repeat', 'visible silk weave', 'natural drape and fit', 'model’s identity unchanged']),

  song('romantic', 'Romantic', Heart, 84, false, 'Songs about love and longing', 'Emotion, sweet melody, 70-100 BPM, guitar, piano, strings', ['tender', 'fingerpicked guitar, piano and strings', 'warm close vocal', 'sweet, slow-rising melody']),
  song('sad', 'Sad', HeartCrack, 68, true, 'Songs about heartbreak, separation and loneliness', 'Deep emotion, 60-80 BPM, piano and violin', ['aching', 'solo piano with a distant violin', 'fragile vocal', 'sparse verses']),
  song('happy', 'Happy', Smile, 120, false, 'Songs about joy, friendship and celebration', 'Positive lyrics, 110-130 BPM, claps and ukulele', ['bright', 'ukulele and hand claps', 'smiling group vocal', 'sing-along chorus']),
  song('soft', 'Soft', Leaf, 72, false, 'Gentle songs that give calm and comfort', 'Soft voice, simple melody, light instruments', ['calm', 'nylon guitar and light bells', 'soft breathy vocal', 'simple melody']),
  song('hard', 'Hard', Flame, 140, true, 'Rock-style songs full of passion and power', 'Energy, heavy drums, distorted guitar, 120-160 BPM', ['fierce', 'distorted guitars and heavy drums', 'powerful raw vocal', 'driving riff']),
  song('motivational', 'Motivational', Building2, 100, false, 'Inspiring songs about courage and success', 'Strong lyrics, a rising chorus, big drums', ['uplifting', 'big drums and brass', 'confident vocal', 'chorus that keeps rising']),
  song('devotional', 'Devotional', CloudMoon, 76, false, 'Bhajans and devotional songs', 'Faith, peace, respectful lyrics, harmonium, tabla, flute', ['peaceful', 'harmonium, tabla and flute', 'respectful call-and-response vocal', 'slow, steady build']),
  song('party', 'Party', PartyPopper, 126, true, 'Dance and fun songs', 'A memorable hook, strong bass, 120-130 BPM', ['high energy', 'strong bass and bright synths', 'catchy repeated hook', 'big drop']),
  song('folk', 'Folk', Trees, 104, false, 'Folk-style songs about village life, seasons and everyday stories', 'Local dialect, simple tune, dhol, flute, group vocals', ['earthy', 'dhol and bamboo flute', 'group vocals', 'simple tune everyone can join']),
  song('birthday', 'Birthday', Cake, 116, false, 'Personalized birthday songs with names and memories', 'Short, cheerful, easy to sing', ['cheerful', 'acoustic pop with claps', 'easy sing-along vocal', 'short and personal']),
  song('rap', 'Rap/Hip-Hop', MicVocal, 92, true, 'Rap verses and hooks', 'Rhyme, flow, beat, a clear message', ['confident', 'boom-bap drums and deep bass', 'tight rhythmic flow', 'four-line hook']),
  song('lofi', 'Lofi', Headphones, 74, true, 'Slow, gentle tracks for studying and relaxing', 'Soft beats, warm sound, a repeating mood', ['mellow', 'dusty drums and warm electric piano', 'soft tape hiss', 'looping mood']),
  song('traditional', 'Traditional Song', Drum, 108, false, 'Traditional-style songs for weddings, festivals and customs', 'Culture, lyrics suited to each ritual, dhol and shehnai', ['festive', 'dhol and shehnai', 'chorus of family voices', 'lyrics that fit the ritual']),
  song('phonk', 'Phonk', Skull, 142, true, 'Dark, high-energy tracks with short vocal hooks', 'Heavy distorted 808 bass, cowbell melody, chopped vocals, 120-160 BPM', ['dark', 'distorted 808 bass and cowbell melody', 'chopped vocal hook', 'relentless drums']),
]
export const agentById = (id: string) => AGENTS.find(a => a.id === id)!
