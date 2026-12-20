import React from "react";
import ReactDOM from "react-dom/client";

import PageWrapper from "@/components/layout/PageWrapper";
import Archive from "./pages/Archive";

import "@/i18n";
import "@/index.css";

import * as styles from "./index.module.css";

const root = ReactDOM.createRoot(document.querySelector(".root")!);

function App() {
    return (
        <PageWrapper contentClassName={styles.wrapper}>
            <Archive />
        </PageWrapper>
    );
}

root.render(<App />);
