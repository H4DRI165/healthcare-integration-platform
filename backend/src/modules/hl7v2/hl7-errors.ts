// A message that cannot be read at all. The route answers with ACK AR.
export class Hl7ParseError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "Hl7ParseError";
  }
}

// A readable message that cannot be applied. The route answers with ACK AE.
export class Hl7ApplicationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "Hl7ApplicationError";
  }
}
