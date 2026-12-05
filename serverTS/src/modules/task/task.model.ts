import mongoose, { Schema, model } from 'mongoose';
import { ITask } from "./task.schema.js";

const taskSchema = new Schema<ITask>({
    title: {
        type: String,
        required: true,
        maxlength: 150
    },
    content: {
        type: String
    },
    status: {
        type: String,
        enum: ['Pending', 'In Progress', 'Complete'],
        required: true,
        default: 'Pending'
    },
    team: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Team',
        default: null
    },
},
    { timestamps: true }
)

export const Task = model<ITask>('Team', taskSchema);