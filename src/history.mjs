export function history(state, action) {
  switch (action.type) {
    case "commit":
      return {
        past: [...state.past.slice(-39), state.present],
        present: action.blocks,
        future: [],
      };
    case "undo":
      return state.past.length
        ? {
            past: state.past.slice(0, -1),
            present: state.past.at(-1),
            future: [state.present, ...state.future],
          }
        : state;
    case "redo":
      return state.future.length
        ? {
            past: [...state.past, state.present],
            present: state.future[0],
            future: state.future.slice(1),
          }
        : state;
    case "reset":
      return { past: [], present: action.blocks, future: [] };
    default:
      return state;
  }
}
