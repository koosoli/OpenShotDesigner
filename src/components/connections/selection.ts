/** What is selected on the technical connections canvas. */
export type ConnectionSelection =
  | { type: 'device'; id: string }
  | { type: 'cable'; id: string }
  | null;
