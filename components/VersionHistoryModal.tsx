import React from 'react';
import { Version } from '../types';
import Card from './Card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from './Table';

interface VersionHistoryModalProps {
  datasetName: string;
  versions: Version[];
  onClose: () => void;
  // FIX: Add optional onSelectVersion prop to fix type error in ProjectView.
  onSelectVersion?: (versionId: string) => void;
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
                    {/* FIX: Conditionally render header for the action button. */}
                    {onSelectVersion && <TableHead></TableHead>}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sortedVersions.map(version => (
                    <TableRow key={version.id}>
                      <TableCell className="font-medium text-white">{version.name}</TableCell>
                      <TableCell>{new Date(version.createdAt).toLocaleString()}</TableCell>
                      <TableCell>{version.rowCount.toLocaleString()}</TableCell>
                      {/* FIX: Conditionally render the "View" button cell if onSelectVersion is provided. */}
                      {onSelectVersion && (
                        <TableCell className="text-right">
                          <button
                            onClick={() => onSelectVersion(version.id)}
                            className="text-brand-purple hover:underline text-sm font-semibold"
                          >
                            View
                          </button>
                        </TableCell>
                      )}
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