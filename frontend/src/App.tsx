import React from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { FilterProvider } from "./context/FilterContext";
import { ProtectedRoute } from "./components/ProtectedRoute";
import { Layout } from "./components/Layout";
import { LoginPage } from "./pages/LoginPage";
import { OverviewPage } from "./pages/OverviewPage";
import { BranchesPage } from "./pages/BranchesPage";
import { SalespersonsPage } from "./pages/SalespersonsPage";
import { ProductsPage } from "./pages/ProductsPage";
import { CustomersPage } from "./pages/CustomersPage";
import { TransactionsPage } from "./pages/TransactionsPage";
import { TargetsPage } from "./pages/TargetsPage";
import { DataUploadPage } from "./pages/DataUploadPage";
import { AdminUsersPage } from "./pages/AdminUsersPage";

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <AuthProvider>
        <FilterProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route element={<ProtectedRoute />}>
              <Route element={<Layout />}>
                <Route path="/" element={<OverviewPage />} />
                <Route path="/branches" element={<BranchesPage />} />
                <Route path="/salespersons" element={<SalespersonsPage />} />
                <Route path="/products" element={<ProductsPage />} />
                <Route path="/customers" element={<CustomersPage />} />
                <Route path="/transactions" element={<TransactionsPage />} />
                <Route path="/targets" element={<TargetsPage />} />
                <Route element={<ProtectedRoute roles={["admin", "manager", "analyst"]} />}>
                  <Route path="/upload" element={<DataUploadPage />} />
                </Route>
                <Route element={<ProtectedRoute roles={["admin"]} />}>
                  <Route path="/admin/users" element={<AdminUsersPage />} />
                </Route>
              </Route>
            </Route>
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </FilterProvider>
      </AuthProvider>
    </BrowserRouter>
  );
};

export default App;
