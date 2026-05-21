import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import OrganisationseinheitenPage from '@/pages/OrganisationseinheitenPage';
import MitarbeiterPage from '@/pages/MitarbeiterPage';
import KennzahlenKatalogPage from '@/pages/KennzahlenKatalogPage';
import KpiErfassungPage from '@/pages/KpiErfassungPage';
import BerichteAnalysenPage from '@/pages/BerichteAnalysenPage';
import PublicFormOrganisationseinheiten from '@/pages/public/PublicForm_Organisationseinheiten';
import PublicFormMitarbeiter from '@/pages/public/PublicForm_Mitarbeiter';
import PublicFormKennzahlenKatalog from '@/pages/public/PublicForm_KennzahlenKatalog';
import PublicFormKpiErfassung from '@/pages/public/PublicForm_KpiErfassung';
import PublicFormBerichteAnalysen from '@/pages/public/PublicForm_BerichteAnalysen';
// <public:imports>
// </public:imports>
// <custom:imports>
const KpiErfassungsrundePage = lazy(() => import('@/pages/intents/KpiErfassungsrundePage'));
const BerichtsErstellungPage = lazy(() => import('@/pages/intents/BerichtsErstellungPage'));
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/6a0f4507f59ba0dfb49298d1" element={<PublicFormOrganisationseinheiten />} />
              <Route path="public/6a0f450c3c05259890c908c5" element={<PublicFormMitarbeiter />} />
              <Route path="public/6a0f450d52ee46a9b2fa58c1" element={<PublicFormKennzahlenKatalog />} />
              <Route path="public/6a0f450dcbf9622a5ec5a7be" element={<PublicFormKpiErfassung />} />
              <Route path="public/6a0f450ebfd6f496a83ec898" element={<PublicFormBerichteAnalysen />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="organisationseinheiten" element={<OrganisationseinheitenPage />} />
                <Route path="mitarbeiter" element={<MitarbeiterPage />} />
                <Route path="kennzahlen-katalog" element={<KennzahlenKatalogPage />} />
                <Route path="kpi-erfassung" element={<KpiErfassungPage />} />
                <Route path="berichte-&-analysen" element={<BerichteAnalysenPage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                <Route path="intents/kpi-erfassungsrunde" element={<Suspense fallback={null}><KpiErfassungsrundePage /></Suspense>} />
                <Route path="intents/berichts-erstellung" element={<Suspense fallback={null}><BerichtsErstellungPage /></Suspense>} />
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
