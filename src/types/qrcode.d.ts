declare module "qrcode" {
  export interface QRCodeOptions {
    width?: number;
    margin?: number;
    errorCorrectionLevel?: "L" | "M" | "Q" | "H";
    color?: {
      dark?: string;
      light?: string;
    };
  }

  export interface QRCodeToStringOptions extends QRCodeOptions {
    type?: "svg" | "terminal" | "utf8";
  }

  export function toDataURL(
    text: string,
    options?: QRCodeOptions,
  ): Promise<string>;

  export function toString(
    text: string,
    options?: QRCodeToStringOptions,
  ): Promise<string>;
}
