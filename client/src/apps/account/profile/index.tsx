import React from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Routes, Route } from "react-router-dom";

import PageWrapper from "@/components/layout/PageWrapper";
import Profile from "./pages/Profile";

import "@/i18n";
import "@/index.css";

const root = ReactDOM.createRoot(document.querySelector(".root")!);

function App() {
    return (
        <BrowserRouter>
            <PageWrapper>
                <Routes>
                    <Route path="/profile/:username" element={<Profile />} />
                </Routes>
            </PageWrapper>
        </BrowserRouter>
    );
}

root.render(<App />);
