/** A room's public name and supplied number, shared by the app and model export.
 * Canonical names and IDs stay stable for saved locations and calibration.
 * @param {{ label: string, displayName?: string, number?: string }} room
 */
export function roomLabel(room) {
  const name = room.displayName ?? room.label;
  return room.number ? `${name} ${room.number}` : name;
}
