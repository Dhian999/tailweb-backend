const express = require("express")
const Joi = require("joi")
const Assignment = require("../models/Assignment")
const { auth, authorize } = require("../middleware/auth")

const router = express.Router()

const assignmentSchema = Joi.object({
  title: Joi.string().min(1).max(100).required(),
  description: Joi.string().min(1).max(1000).required(),
  dueDate: Joi.date().greater("now").required(),
})

const statusUpdateSchema = Joi.object({
  status: Joi.string().valid("draft", "published", "completed").required(),
})

router.get("/", auth, async (req, res) => {
  try {
    const query = {}

    if (req.user.role === "teacher") {
      query.createdBy = req.user._id

      if (req.query.status) {
        query.status = req.query.status
      }
    } else {
      query.status = "published"
    }

    const assignments = await Assignment.find(query).populate("createdBy", "name email").sort({ createdAt: -1 })

    res.json({
      success: true,
      count: assignments.length,
      data: assignments,
    })
  } catch (error) {
    console.error("Get assignments error:", error)
    res.status(500).json({ message: "Server error while fetching assignments" })
  }
})

router.post("/", auth, authorize("teacher"), async (req, res) => {
  try {
    const { error } = assignmentSchema.validate(req.body)
    if (error) {
      return res.status(400).json({ message: error.details[0].message })
    }

    const assignment = new Assignment({
      ...req.body,
      createdBy: req.user._id,
    })

    await assignment.save()
    await assignment.populate("createdBy", "name email")

    res.status(201).json({
      success: true,
      message: "Assignment created successfully",
      data: assignment,
    })
  } catch (error) {
    console.error("Create assignment error:", error)
    res.status(500).json({ message: "Server error while creating assignment" })
  }
})

router.put("/:id", auth, authorize("teacher"), async (req, res) => {
  try {
    const { error } = assignmentSchema.validate(req.body)
    if (error) {
      return res.status(400).json({ message: error.details[0].message })
    }

    const assignment = await Assignment.findOne({
      _id: req.params.id,
      createdBy: req.user._id,
    })

    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found" })
    }

    // if (assignment.status !== "draft") {
    //   return res.status(400).json({
    //     message: "Only draft assignments can be edited",
    //   })
    // }

    Object.assign(assignment, req.body)
    await assignment.save()
    await assignment.populate("createdBy", "name email")

    res.json({
      success: true,
      message: "Assignment updated successfully",
      data: assignment,
    })
  } catch (error) {
    console.error("Update assignment error:", error)
    res.status(500).json({ message: "Server error while updating assignment" })
  }
})


router.delete("/:id", auth, authorize("teacher"), async (req, res) => {
  try {
    const assignment = await Assignment.findOne({
      _id: req.params.id,
      createdBy: req.user._id,
    })

    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found" })
    }

    if (assignment.status !== "draft") {
      return res.status(400).json({
        message: "Only draft assignments can be deleted",
      })
    }

    await Assignment.findByIdAndDelete(req.params.id)

    res.json({
      success: true,
      message: "Assignment deleted successfully",
    })
  } catch (error) {
    console.error("Delete assignment error:", error)
    res.status(500).json({ message: "Server error while deleting assignment" })
  }
})


router.put("/:id/status", auth, authorize("teacher"), async (req, res) => {
  try {
    const { error } = statusUpdateSchema.validate(req.body)
    if (error) {
      return res.status(400).json({ message: error.details[0].message })
    }

    const assignment = await Assignment.findOne({
      _id: req.params.id,
      createdBy: req.user._id,
    })

    if (!assignment) {
      return res.status(404).json({ message: "Assignment not found" })
    }

    const { status } = req.body
    const currentStatus = assignment.status

    if (currentStatus === "completed") {
      return res.status(400).json({
        message: "Completed assignments cannot be modified",
      })
    }

    if (currentStatus === "draft" && status === "completed") {
      return res.status(400).json({
        message: "Cannot move directly from draft to completed",
      })
    }

    assignment.status = status
    await assignment.save()
    await assignment.populate("createdBy", "name email")

    res.json({
      success: true,
      message: "Assignment status updated successfully",
      data: assignment,
    })
  } catch (error) {
    console.error("Update status error:", error)
    res.status(500).json({ message: "Server error while updating status" })
  }
})

module.exports = router
