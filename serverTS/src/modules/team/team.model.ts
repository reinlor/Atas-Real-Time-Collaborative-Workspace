import mongoose, { Schema, model } from 'mongoose';
import { ITeam } from './team.schema.js';

const teamSchema = new Schema<ITeam>({
    name: String,
    owner: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
    members: [{
        user: { type: mongoose.Schema.Types.ObjectId, ref: 'Account' },
        role: { type: String, enum: ['Editor', 'Viewer'], default: 'Editor' }
    }]
})

export const Task = model<ITeam>('Team', teamSchema);