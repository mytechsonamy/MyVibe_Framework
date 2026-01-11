'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import {
  Sprout,
  Factory,
  FolderOpen,
  GitBranch,
  ChevronRight,
  ChevronLeft,
  Check,
  Upload
} from 'lucide-react';

type ProjectType = 'greenfield' | 'brownfield';
type Step = 1 | 2 | 3;

interface ProjectData {
  name: string;
  description: string;
  type: ProjectType;
  // Greenfield specific
  folderPath: string;
  initialRequirement: string;
  // Brownfield specific
  repoUrl: string;
  branch: string;
  analysisDepth: 'quick' | 'full';
}

export default function ProjectCreationWizard() {
  const router = useRouter();
  const [step, setStep] = useState<Step>(1);
  const [projectData, setProjectData] = useState<ProjectData>({
    name: '',
    description: '',
    type: 'greenfield',
    folderPath: '',
    initialRequirement: '',
    repoUrl: '',
    branch: 'main',
    analysisDepth: 'quick',
  });

  const updateProjectData = (updates: Partial<ProjectData>) => {
    setProjectData(prev => ({ ...prev, ...updates }));
  };

  const canProceed = () => {
    if (step === 1) {
      return projectData.name.trim().length > 0;
    }
    if (step === 2) {
      if (projectData.type === 'greenfield') {
        return projectData.folderPath.trim().length > 0;
      }
      return projectData.repoUrl.trim().length > 0;
    }
    return true;
  };

  const handleNext = () => {
    if (step < 3) {
      setStep((step + 1) as Step);
    } else {
      // Create project and go to credentials
      router.push('/onboarding/credentials');
    }
  };

  const handleBack = () => {
    if (step > 1) {
      setStep((step - 1) as Step);
    }
  };

  const steps = [
    { number: 1, label: 'Project Basics' },
    { number: 2, label: 'Project Source' },
    { number: 3, label: 'Confirmation' },
  ];

  return (
    <div className="min-h-screen bg-gradient-to-b from-gray-50 to-gray-100 flex items-center justify-center p-4">
      <Card className="w-full max-w-2xl shadow-xl">
        <CardHeader className="text-center pb-2">
          <CardTitle className="text-2xl font-bold text-gray-900">Create New Project</CardTitle>
          <CardDescription className="text-gray-600">
            Set up your MyVibe project in just a few steps
          </CardDescription>

          {/* Step Indicator */}
          <div className="flex items-center justify-center gap-4 mt-6">
            {steps.map((s, index) => (
              <div key={s.number} className="flex items-center">
                <div className="flex flex-col items-center">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium transition-all ${
                      step > s.number
                        ? 'bg-blue-600 text-white'
                        : step === s.number
                        ? 'bg-blue-600 text-white ring-4 ring-blue-100'
                        : 'bg-gray-200 text-gray-500'
                    }`}
                  >
                    {step > s.number ? <Check className="w-4 h-4" /> : s.number}
                  </div>
                  <span className={`text-xs mt-1 ${step === s.number ? 'text-blue-600 font-medium' : 'text-gray-500'}`}>
                    {s.label}
                  </span>
                </div>
                {index < steps.length - 1 && (
                  <div className={`w-16 h-0.5 mx-2 ${step > s.number ? 'bg-blue-600' : 'bg-gray-200'}`} />
                )}
              </div>
            ))}
          </div>
        </CardHeader>

        <CardContent className="space-y-6 pt-6">
          {/* Step 1: Project Basics */}
          {step === 1 && (
            <div className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="project-name">Project Name *</Label>
                <Input
                  id="project-name"
                  placeholder="Enter your project name"
                  value={projectData.name}
                  onChange={(e) => updateProjectData({ name: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="project-description">
                  Project Description <span className="text-gray-400">(Optional)</span>
                </Label>
                <Textarea
                  id="project-description"
                  placeholder="Describe your project goals and objectives"
                  rows={3}
                  value={projectData.description}
                  onChange={(e) => updateProjectData({ description: e.target.value })}
                />
              </div>

              <div className="space-y-3">
                <Label>Project Type *</Label>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <button
                    onClick={() => updateProjectData({ type: 'greenfield' })}
                    className={`p-5 rounded-xl border-2 text-left transition-all ${
                      projectData.type === 'greenfield'
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <Sprout className={`w-8 h-8 mb-3 ${projectData.type === 'greenfield' ? 'text-green-600' : 'text-gray-400'}`} />
                    <div className={`font-semibold text-lg ${projectData.type === 'greenfield' ? 'text-blue-700' : 'text-gray-700'}`}>
                      Greenfield Project
                    </div>
                    <div className="text-sm text-gray-500 mt-1">
                      Start a brand new project from scratch with fresh requirements and no existing codebase
                    </div>
                  </button>

                  <button
                    onClick={() => updateProjectData({ type: 'brownfield' })}
                    className={`p-5 rounded-xl border-2 text-left transition-all ${
                      projectData.type === 'brownfield'
                        ? 'border-blue-500 bg-blue-50'
                        : 'border-gray-200 hover:border-gray-300'
                    }`}
                  >
                    <Factory className={`w-8 h-8 mb-3 ${projectData.type === 'brownfield' ? 'text-orange-600' : 'text-gray-400'}`} />
                    <div className={`font-semibold text-lg ${projectData.type === 'brownfield' ? 'text-blue-700' : 'text-gray-700'}`}>
                      Brownfield Project
                    </div>
                    <div className="text-sm text-gray-500 mt-1">
                      Analyze and enhance an existing codebase from a Git repository
                    </div>
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Step 2: Project Source */}
          {step === 2 && (
            <div className="space-y-6">
              {projectData.type === 'greenfield' ? (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="folder-path">Project Folder *</Label>
                    <div className="flex gap-2">
                      <Input
                        id="folder-path"
                        placeholder="/path/to/your/project"
                        value={projectData.folderPath}
                        onChange={(e) => updateProjectData({ folderPath: e.target.value })}
                        className="flex-1"
                      />
                      <Button variant="outline" size="icon">
                        <FolderOpen className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="initial-requirement">Initial Requirement</Label>
                    <Textarea
                      id="initial-requirement"
                      placeholder="Describe what you want to build..."
                      rows={4}
                      value={projectData.initialRequirement}
                      onChange={(e) => updateProjectData({ initialRequirement: e.target.value })}
                    />
                    <div className="flex gap-2 mt-2">
                      <Button variant="outline" size="sm" className="gap-1">
                        <Upload className="w-3 h-3" />
                        Upload Document
                      </Button>
                      <Button variant="outline" size="sm">
                        Guided Discovery
                      </Button>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="space-y-2">
                    <Label htmlFor="repo-url">Git Repository URL or Local Path *</Label>
                    <div className="flex gap-2">
                      <Input
                        id="repo-url"
                        placeholder="https://github.com/user/repo or /local/path"
                        value={projectData.repoUrl}
                        onChange={(e) => updateProjectData({ repoUrl: e.target.value })}
                        className="flex-1"
                      />
                      <Button variant="outline" size="icon">
                        <GitBranch className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="branch">Branch</Label>
                    <Input
                      id="branch"
                      placeholder="main"
                      value={projectData.branch}
                      onChange={(e) => updateProjectData({ branch: e.target.value })}
                    />
                  </div>

                  <div className="space-y-3">
                    <Label>Analysis Depth</Label>
                    <div className="grid grid-cols-2 gap-3">
                      <button
                        onClick={() => updateProjectData({ analysisDepth: 'quick' })}
                        className={`p-4 rounded-lg border-2 text-left transition-all ${
                          projectData.analysisDepth === 'quick'
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="font-medium">Quick Scan</div>
                        <div className="text-xs text-gray-500 mt-1">
                          Fast overview of project structure
                        </div>
                      </button>
                      <button
                        onClick={() => updateProjectData({ analysisDepth: 'full' })}
                        className={`p-4 rounded-lg border-2 text-left transition-all ${
                          projectData.analysisDepth === 'full'
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <div className="font-medium">Full Analysis</div>
                        <div className="text-xs text-gray-500 mt-1">
                          Deep analysis with semantic indexing
                        </div>
                      </button>
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* Step 3: Confirmation */}
          {step === 3 && (
            <div className="space-y-6">
              <div className="bg-gray-50 rounded-xl p-6 space-y-4">
                <h3 className="font-semibold text-gray-900">Project Summary</h3>

                <div className="grid grid-cols-2 gap-4 text-sm">
                  <div>
                    <div className="text-gray-500">Project Name</div>
                    <div className="font-medium text-gray-900">{projectData.name}</div>
                  </div>
                  <div>
                    <div className="text-gray-500">Project Type</div>
                    <div className="font-medium text-gray-900 capitalize">{projectData.type}</div>
                  </div>
                  {projectData.description && (
                    <div className="col-span-2">
                      <div className="text-gray-500">Description</div>
                      <div className="font-medium text-gray-900">{projectData.description}</div>
                    </div>
                  )}
                  {projectData.type === 'greenfield' ? (
                    <div className="col-span-2">
                      <div className="text-gray-500">Project Folder</div>
                      <div className="font-medium text-gray-900 font-mono text-xs">
                        {projectData.folderPath}
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="col-span-2">
                        <div className="text-gray-500">Repository</div>
                        <div className="font-medium text-gray-900 font-mono text-xs">
                          {projectData.repoUrl}
                        </div>
                      </div>
                      <div>
                        <div className="text-gray-500">Branch</div>
                        <div className="font-medium text-gray-900">{projectData.branch}</div>
                      </div>
                      <div>
                        <div className="text-gray-500">Analysis</div>
                        <div className="font-medium text-gray-900 capitalize">
                          {projectData.analysisDepth} Scan
                        </div>
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="bg-amber-50 border border-amber-200 rounded-lg p-4 text-sm">
                <div className="font-medium text-amber-800">Data Handling Notice</div>
                <div className="text-amber-700 mt-1">
                  Your code and data will be processed locally using your own API keys.
                  No data is shared with MyVibe servers.
                </div>
              </div>
            </div>
          )}

          {/* Navigation Buttons */}
          <div className="flex justify-between pt-4 border-t">
            <Button
              variant="ghost"
              onClick={handleBack}
              disabled={step === 1}
              className="gap-1"
            >
              <ChevronLeft className="w-4 h-4" />
              Back
            </Button>

            <Button
              onClick={handleNext}
              disabled={!canProceed()}
              className="gap-1 bg-blue-600 hover:bg-blue-700"
            >
              {step === 3 ? 'Create Project' : 'Next'}
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
