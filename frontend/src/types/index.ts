export type VisibilityLevel = 'public' | 'internal' | 'private'
export type MemberType = 'permanent' | 'associate'
export type AccountStatus = 'pending' | 'approved' | 'rejected'

export interface PaginatedResponse<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}

export interface PendingUser {
  id: number
  email: string
  first_name: string
  last_name: string
  date_joined: string
  status: AccountStatus
}

export interface TeamSummary {
  id: number
  name: string
  slug: string
  acronym: string
}

export interface MemberProfile {
  user_id: number
  slug: string
  first_name: string
  last_name: string
  full_name: string
  email: string | null
  member_type: MemberType | null
  team: TeamSummary | null
  photo: string | null
  photo_visibility?: VisibilityLevel
  bio: string
  bio_visibility?: VisibilityLevel
  contact_email: string
  email_visibility?: VisibilityLevel
  phone: string
  phone_visibility?: VisibilityLevel
  office_location: string
  office_location_visibility?: VisibilityLevel
  research_domains: string
  research_domains_visibility?: VisibilityLevel
  orcid_id: string
  google_scholar_url: string
  researchgate_url: string
  linkedin_url: string
  website_url: string
  links_visibility?: VisibilityLevel
}

export interface TeamMemberItem {
  id: number
  user_id: number
  full_name: string
  profile_slug: string
  photo: string | null
  role_in_team: string
  joined_at: string
  is_active: boolean
}

export interface Team {
  id: number
  name: string
  slug: string
  acronym: string
  description: string
  research_axes: string[]
  leader: number | null
  leader_name: string
  leader_slug: string
  members_count?: number
  publications_count?: number
  members?: TeamMemberItem[]
  created_at: string
  updated_at: string
}

export type WorkCategory = 'project' | 'internship' | 'supervision'
export type WorkStatus = 'ongoing' | 'completed'

export interface MemberWork {
  id: number
  member_id: number
  member_name: string
  member_slug: string
  category: WorkCategory
  title: string
  description: string
  role: string
  status: WorkStatus
  start_date: string | null
  end_date: string | null
  institution_or_partner: string
  include_in_cv: boolean
  visibility: VisibilityLevel
  order: number
}

export type PublicationType =
  | 'journal'
  | 'conference'
  | 'book_chapter'
  | 'thesis'
  | 'patent'
  | 'preprint'
  | 'other'

export interface PublicationAuthor {
  id?: number
  member?: number | null
  member_id?: number | null
  member_name?: string
  member_slug?: string
  author_name: string
  order?: number
}

export interface Publication {
  id: number
  title: string
  publication_type: PublicationType
  publication_type_display?: string
  year: number
  publication_date: string | null
  venue: string
  volume: string
  issue: string
  pages: string
  doi: string | null
  url: string
  abstract: string
  authors: PublicationAuthor[]
  teams: TeamSummary[]
  created_by: number | null
  created_by_name: string
  created_at: string
  updated_at: string
}

export interface DOIImportPreview {
  title: string
  publication_type: PublicationType
  year: number
  publication_date: string | null
  venue: string
  volume: string
  issue: string
  pages: string
  doi: string
  url: string
  abstract: string
  authors: PublicationAuthor[]
  already_exists: boolean
  existing_id: number | null
}

export interface NewsItem {
  id: number
  title: string
  slug: string
  summary: string
  content: string
  image: string | null
  author: number | null
  author_name: string
  team_id: number | null
  team_name: string
  team_slug: string
  published_at: string
  is_published: boolean
  created_at: string
}

export interface EquipmentPhoto {
  id: number
  image: string
  caption: string
  is_primary: boolean
  order: number
}

export interface EquipmentItem {
  id: number
  name: string
  slug: string
  category: string
  description: string
  specifications: Record<string, string>
  location: string
  booking_url: string | null
  is_operational: boolean
  photos: EquipmentPhoto[]
  created_at: string
}

export type OfferType = 'stage' | 'pfe' | 'these' | 'postdoc'
export type OfferStatus = 'draft' | 'pending_review' | 'validated' | 'rejected'

export interface OfferItem {
  id: number
  title: string
  offer_type: OfferType
  offer_type_display?: string
  description: string
  requirements: string
  supervisor_id: number | null
  supervisor_name: string
  supervisor_slug: string
  team_id: number
  team_name: string
  team_slug: string
  duration: string
  deadline: string
  contact_email: string
  status: OfferStatus
  status_display?: string
  validated_by: number | null
  validated_by_name: string
  validated_at: string | null
  created_at: string
  updated_at: string
}

export interface UsefulLinkItem {
  id: number
  title: string
  url: string
  category: string
  description: string
  is_internal: boolean
  order: number
}

export interface LabSettings {
  name: string
  presentation: string
  contact_email: string
  contact_phone: string
  address: string
  map_embed_url: string
  updated_at: string
}
