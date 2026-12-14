import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { PatientDetailPage } from "./pages/PatientDetailPage";
import { PatientFormPage } from "./pages/PatientFormPage";
import { PatientsPage } from "./pages/PatientsPage";
import { PlaceholderPage } from "./pages/PlaceholderPage";

export function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Navigate to="/patients" replace />} />
        <Route path="patients" element={<PatientsPage />} />
        <Route path="patients/new" element={<PatientFormPage />} />
        <Route path="patients/:id" element={<PatientDetailPage />} />
        <Route path="patients/:id/edit" element={<PatientFormPage />} />
        <Route
          path="imaging"
          element={<PlaceholderPage title="Imaging studies" />}
        />
        <Route
          path="logs"
          element={<PlaceholderPage title="Integration log" />}
        />
        <Route path="hl7" element={<PlaceholderPage title="Send HL7" />} />
        <Route path="*" element={<PlaceholderPage title="Page not found" />} />
      </Route>
    </Routes>
  );
}
