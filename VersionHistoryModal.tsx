
import React from 'react';
// Fix: Correct import path for types.
import { Version } from './types';
// Fix: Update import path for Card component.
import Card from './components/Card';
// Fix: Update import paths for Table components.
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './components/Table';

interface VersionHistoryModalProps {
  datasetName: string;
  versions: Version[];
  onClose: () => void;
  onSelectVersion: (versionId: string) => void;
}

const VersionHistoryModal: React.FC<VersionHistoryModalProps> = ({ datasetName, versions, onClose, onSelectVersion }) => {
  // Sort versions by date, newest first
  const sortedVersions = [...versions].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  return (
    <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50 animate-fade-in" onClick={onClose}>
      <div className="w-full max-w-3xl" onClick={(e) => e.stopPropagation()}>
        <Card>
          <h2 className="text-xl font-bold mb-4 text-white">Version History: <span className="text-brand-purple">{datasetName}</span></h2>
          
          {sortedVersions.length === 0 ? (
            <p className="text-gray-400 text-center py-8">No saved versions yet.</p>
          ) : (
            <div className="max-h-[60vh] overflow-y-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Version Description</TableHead>
                    <TableHead>Created At</TableHead>
                    <TableHead>Rows</TableHead>
                    <TableHead></TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedVersions.map(version => (
                    <TableRow key={version.id}>
                      <TableCell className="font-medium text-white">{version.name}</TableCell>
                      <TableCell>{new Date(version.createdAt).toLocaleString()}</TableCell>
                      <TableCell>{version.rowCount.toLocaleString()}</TableCell>
                      <TableCell className="text-right">
                        <button 
                          onClick={() => onSelectVersion(version.id)}
                          className="text-brand-purple hover:underline text-sm font-semibold"
                        >
                          View
                        </button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
          
          <div className="mt-8 flex justify-end">
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm bg-zinc-800 text-white rounded-md hover:bg-zinc-700 transition-colors"
            >
              Close
            </button>
          </div>
        </Card>
      </div>
    </div>
  );
};

export default VersionHistoryModal;
