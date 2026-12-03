export type HoverPayload = {
  title: string;
  subtitle?: string;
  body?: string;
  meta?: { label: string; value: string; tone?: "neutral" | "espionage" | "medusa" | "attention" | "positive" }[];
  x: number;
  y: number;
};

class HoverStore {
  current = $state<HoverPayload | null>(null);

  show(payload: Omit<HoverPayload, "x" | "y">, event: PointerEvent | MouseEvent) {
    this.current = {
      ...payload,
      x: event.clientX,
      y: event.clientY,
    };
  }

  move(event: PointerEvent | MouseEvent) {
    if (!this.current) return;
    this.current = {
      ...this.current,
      x: event.clientX,
      y: event.clientY,
    };
  }

  hide() {
    this.current = null;
  }
}

export const hoverTip = new HoverStore();
