// Render with the production theme and an isolated in-memory route history.
import { render } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import type { ReactNode } from "react";
import { Provider } from "@/components/ui/provider";
export function renderWithProviders(ui: ReactNode, route = "/") {
  return render(
    <Provider>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </Provider>,
  );
}
