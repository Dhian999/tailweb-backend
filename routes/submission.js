const express = require("express")
const Joi = require("joi")
const Submission = require("../models/Submission")
const Assignment = require("../models/Assignment")
const { auth, authorize } = require("../middleware/auth")

const router = express.Router()

const submissionSchema = Joi.object({
  assignmentId: Joi.string().required(),
  answer: Joi.string().min(1).max(2000).required(),
})


router.post("/", auth, authorize("student"), async (req, res) => {
  try {
    const { error } = submissionSchema.validate(req.body)
    if (error) {
      return res.status(400).json({ message: error.details[0].message })
    }

    const { assignmentId, answer } = req.body

    const assignment = await Assignment.findById(assignmentId)
    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found" })
    }

    if (assignment.status !== "published") {
      return res.status(400).json({
        message: "Assignment is not available for submission",
      })
    }
    if (new Date() > assignment.dueDate) {
      return res.status(400).json({
        message: "Assignment due date has passed",
      })
    }

    const existingSubmission = await Submission.findOne({
      assignmentId,
      studentId: req.user._id,
    })

    if (existingSubmission) {
      return res.status(400).json({
        message: "You have already submitted an answer for this assignment",
      })
    }
    const submission = new Submission({
      assignmentId,
      studentId: req.user._id,
      answer,
    })

    await submission.save()
    await submission.populate([
      { path: "assignmentId", select: "title description dueDate" },
      { path: "studentId", select: "name email" },
    ])

    res.status(201).json({
      success: true,
      message: "Answer submitted successfully",
      data: submission,
    })
  } catch (error) {
    console.error("Submit answer error:", error)
    res.status(500).json({ message: "Server error while submitting answer" })
  }
})

router.get("/:assignmentId", auth, authorize("teacher"), async (req, res) => {
  try {
    const { assignmentId } = req.params

    const assignment = await Assignment.findOne({
      _id: assignmentId,
      createdBy: req.user._id,
    })

    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found" })
    }

    const submissions = await Submission.find({ assignmentId })
      .populate("studentId", "name email")
      .populate("assignmentId", "title description dueDate status")
      .sort({ submittedAt: -1 })

    res.json({
      success: true,
      count: submissions.length,
      assignment: {
        id: assignment._id,
        title: assignment.title,
        description: assignment.description,
        dueDate: assignment.dueDate,
        status: assignment.status,
      },
      data: submissions,
    })
  } catch (error) {
    console.error("Get submissions error:", error)
    res.status(500).json({ message: "Server error while fetching submissions" })
  }
})

router.get("/student/:assignmentId", auth, authorize("student"), async (req, res) => {
  try {
    console.log("inside student submission route");
    const { assignmentId } = req.params

    const submission = await Submission.findOne({
      assignmentId,
      studentId: req.user._id,
    }).populate("assignmentId", "title description dueDate status")

    // if (!submission) {
    //   console.log("No submission found");
    //   return res.status(404).json({ message: "No submission found" })
    // }

    res.json({
      success: true,
      data: submission,
    })
  } catch (error) {
    console.error("Get student submission error:", error)
    res.status(500).json({ message: "Server error while fetching submission" })
  }
})

router.put("/:id/review", auth, authorize("teacher"), async (req, res) => {
  try {
    const submission = await Submission.findById(req.params.id).populate("assignmentId", "createdBy")

    if (!submission) {
      return res.status(404).json({ message: "Submission not found" })
    }

    if (submission.assignmentId.createdBy.toString() !== req.user._id.toString()) {
      return res.status(403).json({ message: "Access denied" })
    }

    submission.reviewed = true
    await submission.save()

    res.json({
      success: true,
      message: "Submission marked as reviewed",
      data: submission,
    })
  } catch (error) {
    console.error("Review submission error:", error)
    res.status(500).json({ message: "Server error while reviewing submission" })
  }
})

module.exports = router
