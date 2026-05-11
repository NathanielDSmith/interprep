require 'sinatra'
require 'json'
require 'securerandom'

DATA_FILE = File.join(__dir__, 'data', 'jobs.json')

def load_jobs
  return [] unless File.exist?(DATA_FILE)
  JSON.parse(File.read(DATA_FILE))
rescue JSON::ParserError
  []
end

def save_jobs(jobs)
  File.write(DATA_FILE, JSON.pretty_generate(jobs))
end

get '/' do
  @jobs = load_jobs
  erb :index
end

get '/jobs/new' do
  erb :new_job
end

post '/jobs' do
  company = params[:company].to_s.strip
  role    = params[:role].to_s.strip
  halt 400, 'Company and role are required' if company.empty? || role.empty?

  jobs = load_jobs
  job = {
    'id'           => SecureRandom.hex(6),
    'company'      => company,
    'role'         => role,
    'interview_at' => params[:interview_at].to_s.strip,
    'created_at'   => Time.now.iso8601,
    'checklist'    => [],
    'topics'       => [],
    'keywords'     => [],
    'questions'    => [],
    'quiz'         => [],
    'notes'        => ''
  }
  jobs << job
  save_jobs(jobs)
  redirect "/jobs/#{job['id']}"
end

get '/jobs/:id' do
  jobs = load_jobs
  @job = jobs.find { |j| j['id'] == params[:id] }
  halt 404, 'Job not found' unless @job
  @job['quiz'] ||= []
  erb :job
end

delete '/jobs/:id' do
  jobs    = load_jobs
  updated = jobs.reject { |j| j['id'] == params[:id] }
  halt 404, 'Job not found' if updated.length == jobs.length
  save_jobs(updated)
  redirect '/'
end

put '/api/jobs/:id' do
  content_type :json
  jobs = load_jobs
  idx  = jobs.index { |j| j['id'] == params[:id] }
  halt 404, { error: 'Not found' }.to_json unless idx
  body = JSON.parse(request.body.read)
  allowed = %w[checklist topics keywords questions quiz notes]
  allowed.each { |key| jobs[idx][key] = body[key] if body.key?(key) }
  save_jobs(jobs)
  jobs[idx].to_json
end

patch '/jobs/:id' do
  content_type :json
  jobs = load_jobs
  idx  = jobs.index { |j| j['id'] == params[:id] }
  halt 404, { error: 'Not found' }.to_json unless idx
  body = JSON.parse(request.body.read)
  jobs[idx]['interview_at'] = body['interview_at'].to_s.strip
  save_jobs(jobs)
  jobs[idx].to_json
end
