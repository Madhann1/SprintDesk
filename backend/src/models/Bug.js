const mongoose = require('mongoose');

const BUG_SEVERITIES = ['Low', 'Medium', 'High', 'Critical'];
const BUG_STATUSES = ['Open', 'Investigating', 'Resolved', 'Closed'];

const bugSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Bug title is required'],
      trim: true,
      minlength: [2, 'Bug title must be at least 2 characters'],
      maxlength: [150, 'Bug title cannot exceed 150 characters'],
    },
    description: {
      type: String,
      required: [true, 'Bug description is required'],
      trim: true,
      maxlength: [3000, 'Description cannot exceed 3000 characters'],
    },
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Related project is required'],
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    assignedTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    severity: {
      type: String,
      enum: {
        values: BUG_SEVERITIES,
        message: 'Severity must be Low, Medium, High, or Critical',
      },
      default: 'Medium',
    },
    status: {
      type: String,
      enum: {
        values: BUG_STATUSES,
        message: 'Status must be Open, Investigating, Resolved, or Closed',
      },
      default: 'Open',
    },
  },
  {
    timestamps: true,
  }
);

bugSchema.index({ project: 1, status: 1, severity: 1 });
bugSchema.index({ assignedTo: 1 });
bugSchema.index({ createdAt: -1 });

bugSchema.set('toJSON', {
  transform: (_doc, ret) => {
    delete ret.__v;
    return ret;
  },
});

const Bug = mongoose.model('Bug', bugSchema);

module.exports = Bug;
module.exports.BUG_SEVERITIES = BUG_SEVERITIES;
module.exports.BUG_STATUSES = BUG_STATUSES;
