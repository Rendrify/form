import { Shell } from "./components/Shell";
import { ROUTINES, type RoutineKey } from "./lib/types";
import { useRoute } from "./lib/router";
import { Development } from "./pages/Development";
import { Guide } from "./pages/Guide";
import { Home } from "./pages/Home";
import { Products } from "./pages/Products";
import { Routine } from "./pages/Routine";
import { Settings } from "./pages/Settings";
import { SkinSettings } from "./pages/SkinSettings";

function Page() {
  const [a, b, c] = useRoute();
  if (a === "rutin" && ROUTINES.includes(b as RoutineKey)) {
    return c === "guide" ? <Guide routine={b as RoutineKey} /> : <Routine routine={b as RoutineKey} />;
  }
  if (a === "produkter") return <Products />;
  if (a === "utveckling") return <Development tab={b} />;
  if (a === "installningar") return <Settings />;
  if (a === "hud") return <SkinSettings />;
  return <Home />;
}

export function App() {
  return (
    <Shell>
      <Page />
    </Shell>
  );
}
