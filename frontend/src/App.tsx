import { Routes, Route } from 'react-router-dom'
import AppShell from '@/components/layout/AppShell'
import HomePage from '@/pages/HomePage'
import LaboratoryPage from '@/pages/LaboratoryPage'
import TeamsPage from '@/pages/TeamsPage'
import TeamDetailPage from '@/pages/TeamDetailPage'
import MembersPage from '@/pages/MembersPage'
import MemberDetailPage from '@/pages/MemberDetailPage'
import NewsPage from '@/pages/NewsPage'
import PublicationsPage from '@/pages/PublicationsPage'
import EquipmentPage from '@/pages/EquipmentPage'
import EquipmentDetailPage from '@/pages/EquipmentDetailPage'
import OffersPage from '@/pages/OffersPage'
import LinksPage from '@/pages/LinksPage'
import ContactPage from '@/pages/ContactPage'
import NotFoundPage from '@/pages/NotFoundPage'
import PendingApprovalPage from '@/pages/PendingApprovalPage'
import ProfileEditPage from '@/pages/ProfileEditPage'
import DirectorAccountsPage from '@/pages/DirectorAccountsPage'

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/laboratoire" element={<LaboratoryPage />} />
        <Route path="/equipes" element={<TeamsPage />} />
        <Route path="/equipes/:slug" element={<TeamDetailPage />} />
        <Route path="/membres" element={<MembersPage />} />
        <Route path="/membres/:slug" element={<MemberDetailPage />} />
        <Route path="/actualites" element={<NewsPage />} />
        <Route path="/publications" element={<PublicationsPage />} />
        <Route path="/equipements" element={<EquipmentPage />} />
        <Route path="/equipements/:id" element={<EquipmentDetailPage />} />
        <Route path="/offres" element={<OffersPage />} />
        <Route path="/liens" element={<LinksPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/mon-profil" element={<ProfileEditPage />} />
        <Route path="/direction/comptes" element={<DirectorAccountsPage />} />
        <Route path="/en-attente" element={<PendingApprovalPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AppShell>
  )
}
