import { Routes, Route } from 'react-router-dom'
import AppShell from '@/components/layout/AppShell'
import HomePage from '@/pages/HomePage'
import LaboratoryPage from '@/pages/LaboratoryPage'
import NewsPage from '@/pages/NewsPage'
import TeamsPage from '@/pages/TeamsPage'
import TeamDetailPage from '@/pages/TeamDetailPage'
import MembersPage from '@/pages/MembersPage'
import MemberProfilePage from '@/pages/MemberProfilePage'
import PublicationsPage from '@/pages/PublicationsPage'
import EquipmentPage from '@/pages/EquipmentPage'
import EquipmentDetailPage from '@/pages/EquipmentDetailPage'
import OffersPage from '@/pages/OffersPage'
import LinksPage from '@/pages/LinksPage'
import ContactPage from '@/pages/ContactPage'
import AdminDashboardPage from '@/pages/AdminDashboardPage'
import NotFoundPage from '@/pages/NotFoundPage'
import PendingApprovalPage from '@/pages/PendingApprovalPage'

export default function App() {
  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/laboratoire" element={<LaboratoryPage />} />
        <Route path="/actualites" element={<NewsPage />} />
        <Route path="/equipes" element={<TeamsPage />} />
        <Route path="/equipes/:slug" element={<TeamDetailPage />} />
        <Route path="/membres" element={<MembersPage />} />
        <Route path="/membres/:slug" element={<MemberProfilePage />} />
        <Route path="/publications" element={<PublicationsPage />} />
        <Route path="/equipements" element={<EquipmentPage />} />
        <Route path="/equipements/:slug" element={<EquipmentDetailPage />} />
        <Route path="/offres" element={<OffersPage />} />
        <Route path="/liens" element={<LinksPage />} />
        <Route path="/contact" element={<ContactPage />} />
        <Route path="/gestion" element={<AdminDashboardPage />} />
        <Route path="/en-attente" element={<PendingApprovalPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </AppShell>
  )
}
