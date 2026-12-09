// backend/src/modules/audit/audit-log.model.ts
import { Schema, model, type InferSchemaType } from "mongoose";

// কে, কখন, কী করলেন এবং আগের ও পরের মান: একবার লেখা হলে বদলানো যাবে না
const auditLogSchema = new Schema(
  {
    actorId: { type: String, required: true, index: true },
    actorEmail: { type: String, required: true },
    actorRole: { type: String, required: true },
    // যেমন "mcq.create", "topic.delete", "admin.role_change"
    action: { type: String, required: true, index: true },
    entityType: { type: String, required: true },
    entityId: { type: String },
    before: { type: Schema.Types.Mixed },
    after: { type: Schema.Types.Mixed },
    ip: { type: String },
    userAgent: { type: String },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    collection: "auditLogs",
  },
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ entityType: 1, entityId: 1 });

// লগ আপডেট বা মোছা নিষিদ্ধ (অপরিবর্তনীয়)
const blocked = () => {
  throw new Error("Audit Log পরিবর্তন বা মোছা যায় না");
};
auditLogSchema.pre("updateOne", blocked);
auditLogSchema.pre("updateMany", blocked);
auditLogSchema.pre("findOneAndUpdate", blocked);
auditLogSchema.pre("deleteOne", blocked);
auditLogSchema.pre("deleteMany", blocked);
auditLogSchema.pre("findOneAndDelete", blocked);

export type AuditLogDoc = InferSchemaType<typeof auditLogSchema>;
export const AuditLog = model("AuditLog", auditLogSchema);
