/* The site's routing; the only module that knows it is wouter. */
export { Link, Route, Switch } from "wouter";
export { BrowserRouter } from "./BrowserRouter.tsx";
export { createHistory, type AppHistory } from "./history.ts";
export { NavLink } from "./NavLink.tsx";
export { useBlocker, type Blocker } from "./useBlocker.ts";
