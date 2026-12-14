import {
  createContext,
  startTransition,
  useContext,
  useLayoutEffect,
  useState,
  type ReactNode,
} from "react";
import { Router } from "wouter";

import { createHistory, type AppHistory } from "./history.ts";

const HistoryContext = createContext<AppHistory | null>(null);
const PathContext = createContext("/");

export const useAppHistory = (): AppHistory => {
  const history = useContext(HistoryContext);
  if (!history) throw new Error("useAppHistory outside <BrowserRouter>");
  return history;
};

/** wouter's location hook: the path this router shows, and its navigate. */
const useAppLocation = (): [string, AppHistory["navigate"]] => [
  useContext(PathContext),
  useAppHistory().navigate,
];

/**
 * The site's router: wouter over AppHistory. A new path is shown in a
 * transition, as react-router did: the current page stays on screen
 * until the next one's chunk has loaded.
 */
export const BrowserRouter = ({
  history: given,
  children,
}: {
  history?: AppHistory;
  children: ReactNode;
}) => {
  const [history] = useState(() => given ?? createHistory());
  const [path, setPath] = useState(history.path);

  useLayoutEffect(() => {
    const show = () => {
      const next = history.path();
      startTransition(() => setPath(next));
    };
    show();
    return history.subscribe(show);
  }, [history]);

  return (
    <HistoryContext.Provider value={history}>
      <PathContext.Provider value={path}>
        <Router hook={useAppLocation}>{children}</Router>
      </PathContext.Provider>
    </HistoryContext.Provider>
  );
};
