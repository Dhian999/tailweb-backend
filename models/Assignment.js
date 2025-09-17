const mongoose = require("mongoose")

const assignmentSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, "Title is required"],
      trim: true,
      maxlength: [100, "Title cannot exceed 100 characters"],
    },
    description: {
      type: String,
      required: [true, "Description is required"],
      trim: true,
      maxlength: [1000, "Description cannot exceed 1000 characters"],
    },
    dueDate: {
      type: Date,
      required: [true, "Due date is required"],
      validate: {
        validator: (value) => value > new Date(),
        message: "Due date must be in the future",
      },
    },
    status: {
      type: String,
      enum: ["draft", "published", "completed"],
      default: "draft",
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
  },
  {
    timestamps: true,
  },
)

assignmentSchema.index({ createdBy: 1, status: 1 })
assignmentSchema.index({ status: 1, dueDate: 1 })

module.exports = mongoose.model("Assignment", assignmentSchema)
