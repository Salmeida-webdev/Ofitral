import React from "react";
import {createRoot} from "react-dom/client";
import "@fontsource-variable/gabarito";
import "@fontsource-variable/atkinson-hyperlegible-next";
import "../app/globals.css";
import Marketplace from "../components/Marketplace";
createRoot(document.getElementById("root")!).render(<Marketplace/>);
