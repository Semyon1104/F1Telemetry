declare module 'dom-to-image' {
  interface DomToImageOptions {
    quality?: number;
    bgcolor?: string;
    style?: Record<string, string>;
    width?: number;
    height?: number;
  }

  interface DomToImage {
    toPng(node: Node, options?: DomToImageOptions): Promise<string>;
  }

  const domtoimage: DomToImage;
  export default domtoimage;
}