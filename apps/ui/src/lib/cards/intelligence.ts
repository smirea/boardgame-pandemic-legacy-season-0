export function intelligencePrint(ref: string, text: string) {
  switch (ref) {
    case "operations/77":
      return text + "\n\nFolded weather map of the central and eastern United States. White rings surround the Midwest. Black fronts marked with triangles and semicircles curve through the plains and along the Gulf and Atlantic coasts. A three-row key sits at lower right.";
    case "operations/78":
      return text + "\n\nHand-drawn sketch. From an X outside a corner, one arrow points right to a ladder shape, another down beside a boxed eye. A box with a question mark sits to the right of the eye. Above it are three short bars on a rectangle. Below the eye, three loops with wavy lines cross an edge.";
    case "operations/79":
      return text.replace("4. BOAT NO.\n", "4. BOAT NO.\nBlank\n").replace("\nRECEIVED\n", "\nRound stamp · RECEIVED\n");
    case "operations/80":
      return text + "\n\nFloor plan. A red circle with a diagonal slash marks the upper end of a U-shaped outline, open at the bottom. Two ridged roofs run across the top, one directly above the mark. To the right, a cross marks the bend of an L-shaped building. Five vehicles line up beside a long building at upper left.";
    case "operations/82":
      return text + "\n\nTorn blueprint. Corridors link two rows of rooms. A hole is burned through the middle of three red rooms in the top row. A white cross marks an L above the rightmost one. Below, four red rooms sit beside a green one with a ring stain. The first red room has two rows of four circles.";
    default:
      return text;
  }
}
