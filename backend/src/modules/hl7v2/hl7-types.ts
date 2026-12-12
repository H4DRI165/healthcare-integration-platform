// Parsed subset of an ADT message. Fields stay close to HL7 so the handler can
// decide whether a value is applicable (AE) rather than unparseable (AR).
export interface Hl7PatientFields {
  mrn: string;
  familyName: string;
  givenName: string;
  birthDate: string; // YYYYMMDD, as sent in PID-7
  sex: string; // raw PID-8 value
}

export interface Hl7Message {
  messageType: string; // MSH-9.1, for example ADT
  triggerEvent: string; // MSH-9.2, for example A04
  controlId: string; // MSH-10
  version: string; // MSH-12
  sendingApplication: string; // MSH-3, swapped into the ACK
  sendingFacility: string; // MSH-4
  receivingApplication: string; // MSH-5
  receivingFacility: string; // MSH-6
  patient: Hl7PatientFields;
  patientClass: string | null; // PV1-2, stored in the log only
}
