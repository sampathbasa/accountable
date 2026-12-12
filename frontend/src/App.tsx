import { QueryClientProvider } from '@tanstack/react-query';
import { useState } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router';

import { makeQueryClient } from './api/queryClient';
import { SignedIn } from './auth/SignedIn';
import { Layout } from './components/Layout';
import { Toaster } from './components/Toaster';
import { ContactPage } from './pages/ContactPage';
import { Contacts } from './pages/Contacts';
import { Dashboard } from './pages/Dashboard';
import { DealPage } from './pages/DealPage';
import { Deals } from './pages/Deals';
import { NotFound } from './pages/NotFound';
import { OrganizationPage } from './pages/OrganizationPage';
import { Organizations } from './pages/Organizations';
import { Pipeline } from './pages/Pipeline';

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Dashboard />} />
        <Route path="pipeline" element={<Pipeline />} />
        <Route path="deals" element={<Deals />} />
        <Route path="deals/:id" element={<DealPage />} />
        <Route path="contacts" element={<Contacts />} />
        <Route path="contacts/:id" element={<ContactPage />} />
        <Route path="organizations" element={<Organizations />} />
        <Route path="organizations/:id" element={<OrganizationPage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

export function App() {
  const [client] = useState(makeQueryClient);
  return (
    <QueryClientProvider client={client}>
      <BrowserRouter>
        <Toaster>
          <SignedIn>
            <AppRoutes />
          </SignedIn>
        </Toaster>
      </BrowserRouter>
    </QueryClientProvider>
  );
}
