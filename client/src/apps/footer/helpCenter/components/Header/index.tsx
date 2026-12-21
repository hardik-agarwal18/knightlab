import React, { ReactNode } from "react";

import * as styles from "./Header.module.css";

interface HeaderProps {
    image?: string;
    children: ReactNode;
    size?: string;
    as?: "h1" | "h2" | "span";
}

function Header({ image, children, size, as = "span" }: HeaderProps) {
    const Element = as;

    return (
        <Element className={styles.header} style={{ fontSize: size || "1.3rem", margin: 0 }}>
            {image && <img src={image} height={30} alt="" />}
            <b>{children}</b>
        </Element>
    );
}

export default Header;
