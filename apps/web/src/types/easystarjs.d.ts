declare module 'easystarjs' {
  interface Point {
    x: number;
    y: number;
  }

  class js {
    setGrid(grid: number[][]): void;
    setAcceptableTiles(tiles: number[] | number): void;
    enableDiagonals(): void;
    disableDiagonals(): void;
    findPath(
      startX: number,
      startY: number,
      endX: number,
      endY: number,
      callback: (path: Point[] | null) => void,
    ): void;
    calculate(): void;
  }

  const EasyStar: { js: typeof js };
  export default EasyStar;
}
