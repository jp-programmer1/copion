import { Image, Link2, Palette, Type, type LucideIcon } from 'lucide-react'
import type { Kind } from '../shared/types'

export const KIND_ICON: Record<Kind, LucideIcon> = { text: Type, link: Link2, color: Palette, image: Image }
