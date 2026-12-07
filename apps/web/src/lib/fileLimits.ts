const hostedLimitMb = Number(process.env.NEXT_PUBLIC_UPLOAD_LIMIT_MB) || Infinity;

export const chatLimitMb = Math.min(10, hostedLimitMb);
export const pdfLimitMb = Math.min(20, hostedLimitMb);
export const photoLimitMb = Math.min(5, hostedLimitMb);
